import { randomUUID } from 'crypto'
import prisma from '@/lib/prisma'
import { PAYMENT_METHOD_CASH } from '@/lib/pricing'

export interface BookingData {
  id?: string
  tenantId?: string
  clientName: string
  clientPhone: string
  serviceName: string
  professionalName?: string | null
  date: string
  time: string
  status?: string
  totalPrice?: number | null
  paymentMethod?: string | null
  paymentStatus?: string
  paymentId?: string | null
  preferenceId?: string | null
  clientEmail?: string | null
  clientNotes?: string | null
  createdAt?: string | Date
  updatedAt?: string | Date
}

// Valor por defecto invisible para la columna professionalName en la base de datos
export const DEFAULT_PROFESSIONAL_NAME = 'Barbería General'

let postgresTableEnsured = false

async function ensurePostgresBookingTable(): Promise<void> {
  if (postgresTableEnsured) return
  const dbUrl = process.env.DATABASE_URL?.trim() || ''
  if (!/^postgres(ql)?:\/\//i.test(dbUrl)) {
    postgresTableEnsured = true
    return
  }
  try {
    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS "Booking" (
        "id" TEXT NOT NULL,
        "tenantId" TEXT NOT NULL DEFAULT 'tenant-golden-blade',
        "clientName" TEXT NOT NULL,
        "clientPhone" TEXT NOT NULL,
        "serviceName" TEXT NOT NULL,
        "professionalName" TEXT DEFAULT 'Facundo "El Maestro" Rossi',
        "date" TEXT NOT NULL,
        "time" TEXT NOT NULL,
        "status" TEXT NOT NULL DEFAULT 'CONFIRMED',
        "totalPrice" DOUBLE PRECISION DEFAULT 0,
        "paymentMethod" TEXT DEFAULT 'Efectivo / Transferencia en el local',
        "paymentStatus" TEXT NOT NULL DEFAULT 'PENDING',
        "paymentId" TEXT,
        "preferenceId" TEXT,
        "clientEmail" TEXT,
        "clientNotes" TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "Booking_pkey" PRIMARY KEY ("id")
      );
    `)
    await prisma.$executeRawUnsafe(`
      CREATE INDEX IF NOT EXISTS "Booking_tenantId_date_idx" ON "Booking"("tenantId", "date");
    `)
    await prisma.$executeRawUnsafe(`
      CREATE INDEX IF NOT EXISTS "Booking_date_idx" ON "Booking"("date");
    `)
    postgresTableEnsured = true
  } catch (err) {
    console.warn('[Bookings] Aviso al verificar/crear tabla Booking en PostgreSQL:', err)
  }
}

/** Se lanza cuando el horario ya tiene una reserva activa. */
export class SlotTakenError extends Error {
  constructor(message = 'Ese horario ya fue reservado. Por favor elegí otro.') {
    super(message)
    this.name = 'SlotTakenError'
  }
}

function hasPrismaCode(error: unknown, code: string): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { code?: string }).code === code
  )
}

/**
 * Reservas activas (no canceladas) entre dos fechas, ambas incluidas.
 * Consulta directo y sólo crea la tabla si falta, para no sumar viajes a la base en cada lectura.
 */
async function getActiveBookings(
  tenantId: string,
  from: string,
  to: string
): Promise<Pick<BookingData, 'date' | 'time'>[]> {
  const query = () =>
    prisma.booking.findMany({
      where: { tenantId, date: { gte: from, lte: to }, status: { not: 'CANCELLED' } },
      select: { date: true, time: true },
    })
  try {
    return await query()
  } catch (error) {
    // P2021: la tabla todavía no existe
    if (!hasPrismaCode(error, 'P2021')) throw error
    await ensurePostgresBookingTable()
    return await query()
  }
}

/**
 * Horarios ocupados de cada día del rango, en una sola consulta.
 */
export async function getBookedTimesByDate(
  tenantId: string,
  from: string,
  to: string
): Promise<Record<string, string[]>> {
  const byDate: Record<string, string[]> = {}
  for (const { date, time } of await getActiveBookings(tenantId, from, to)) {
    const times = (byDate[date] ??= [])
    if (!times.includes(time)) times.push(time)
  }
  return byDate
}

/**
 * Horarios ocupados de un día (cupo directo por horario).
 */
export async function getBookedTimes(
  tenantId: string,
  date: string
): Promise<string[]> {
  return (await getBookedTimesByDate(tenantId, date, date))[date] ?? []
}

/**
 * Crea una reserva garantizando 1 sola reserva activa por fecha/hora.
 * Si la base no responde lanza el error: nunca se confirma una reserva que no quedó guardada.
 * Pasa un professionalName por defecto de forma invisible para mantener compatibilidad con la tabla.
 */
export async function createBooking(data: BookingData): Promise<BookingData> {
  const generatedId = 'bk_' + randomUUID().replace(/-/g, '').substring(0, 20)
  const tenantId = data.tenantId || 'tenant-golden-blade'

  const active = await getActiveBookings(tenantId, data.date, data.date)
  if (active.some((b) => b.time === data.time)) {
    throw new SlotTakenError()
  }

  const professionalName = data.professionalName || DEFAULT_PROFESSIONAL_NAME

  const fullData: BookingData = {
    ...data,
    id: data.id || generatedId,
    tenantId,
    professionalName,
    status: data.status || 'CONFIRMED',
    paymentStatus: data.paymentStatus || 'PENDING',
    createdAt: new Date(),
    updatedAt: new Date(),
  }

  try {
    await ensurePostgresBookingTable()
    const created = await prisma.booking.create({
      data: {
        id: fullData.id,
        tenantId,
        clientName: fullData.clientName,
        clientPhone: fullData.clientPhone,
        serviceName: fullData.serviceName,
        professionalName,
        date: fullData.date,
        time: fullData.time,
        status: fullData.status || 'CONFIRMED',
        totalPrice: fullData.totalPrice || 0,
        paymentMethod: fullData.paymentMethod || PAYMENT_METHOD_CASH,
        paymentStatus: fullData.paymentStatus || 'PENDING',
        paymentId: fullData.paymentId || null,
        preferenceId: fullData.preferenceId || null,
        clientEmail: fullData.clientEmail || null,
        clientNotes: fullData.clientNotes || null,
      },
    })
    return created as BookingData
  } catch (error) {
    // P2002: violación de unicidad
    if (hasPrismaCode(error, 'P2002')) {
      throw new SlotTakenError()
    }
    throw error
  }
}

export async function getBookings(tenantId?: string): Promise<BookingData[]> {
  await ensurePostgresBookingTable()
  return (await prisma.booking.findMany({
    where: tenantId ? { tenantId } : {},
    orderBy: [{ date: 'asc' }, { time: 'asc' }],
  })) as BookingData[]
}

export async function getBookingById(id: string): Promise<BookingData | null> {
  await ensurePostgresBookingTable()
  return (await prisma.booking.findUnique({ where: { id } })) as BookingData | null
}

/** Actualiza una reserva. Devuelve null si no existe; si la base no responde lanza el error. */
async function updateBooking(
  id: string,
  data: Partial<Pick<BookingData, 'status' | 'paymentStatus' | 'paymentId' | 'preferenceId'>>
): Promise<BookingData | null> {
  await ensurePostgresBookingTable()
  try {
    return (await prisma.booking.update({ where: { id }, data })) as BookingData
  } catch (error) {
    // P2025: el registro no existe
    if (hasPrismaCode(error, 'P2025')) return null
    throw error
  }
}

export async function cancelBooking(id: string): Promise<BookingData | null> {
  return updateBooking(id, { status: 'CANCELLED' })
}

export async function updateBookingPayment(
  id: string,
  paymentData: {
    paymentStatus: string
    paymentId?: string | null
    preferenceId?: string | null
    status?: string
  }
): Promise<BookingData | null> {
  return updateBooking(id, {
    paymentStatus: paymentData.paymentStatus,
    ...(paymentData.paymentId ? { paymentId: paymentData.paymentId } : {}),
    ...(paymentData.preferenceId ? { preferenceId: paymentData.preferenceId } : {}),
    ...(paymentData.status ? { status: paymentData.status } : {}),
  })
}

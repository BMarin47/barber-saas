import { NextResponse } from 'next/server'
import { getBookedTimes, getBookedTimesByDate } from '@/lib/bookings'
import { mockTenant } from '@/data/mock-tenant'

export const dynamic = 'force-dynamic'

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const MAX_RANGE_DAYS = 31
const DAY_MS = 24 * 60 * 60 * 1000

function isValidRange(from: string, to: string): boolean {
  if (!DATE_RE.test(from) || !DATE_RE.test(to)) return false
  const days = (Date.parse(to) - Date.parse(from)) / DAY_MS
  return days >= 0 && days < MAX_RANGE_DAYS
}

/**
 * GET /api/availability?date=YYYY-MM-DD&tenantId=<id>            -> { bookedTimes }
 * GET /api/availability?from=YYYY-MM-DD&to=YYYY-MM-DD&tenantId=  -> { bookedByDate }
 * Devuelve sólo los horarios ocupados (sin datos personales) para pintar "Ya ocupado".
 */
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url)
    const tenantId = searchParams.get('tenantId') || mockTenant.id
    const from = searchParams.get('from')
    const to = searchParams.get('to')

    if (from !== null || to !== null) {
      if (!isValidRange(from || '', to || '')) {
        return NextResponse.json({ success: false, error: 'Rango de fechas inválido' }, { status: 400 })
      }
      const bookedByDate = await getBookedTimesByDate(tenantId, from as string, to as string)
      return NextResponse.json(
        { success: true, bookedByDate },
        { headers: { 'Cache-Control': 'no-store' } }
      )
    }

    const date = searchParams.get('date') || ''
    if (!DATE_RE.test(date)) {
      return NextResponse.json({ success: false, error: 'Fecha inválida' }, { status: 400 })
    }

    const bookedTimes = await getBookedTimes(tenantId, date)
    return NextResponse.json(
      { success: true, bookedTimes },
      { headers: { 'Cache-Control': 'no-store' } }
    )
  } catch (error) {
    console.error('Error en GET /api/availability:', error)
    return NextResponse.json(
      { success: false, error: 'No se pudo consultar la disponibilidad' },
      { status: 500 }
    )
  }
}

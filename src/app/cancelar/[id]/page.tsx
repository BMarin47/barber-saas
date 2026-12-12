'use client'

import React, { useState, useEffect, use } from 'react'
import Link from 'next/link'
import { motion, useReducedMotion } from 'framer-motion'
import {
  Scissors,
  Calendar,
  Clock,
  User,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Loader2,
  ArrowLeft,
} from 'lucide-react'
import { mockTenant } from '@/data/mock-tenant'
import { brandStyle } from '@/theme/brand'

/** "2026-12-11" → "viernes 11 de diciembre" */
function friendlyDate(dateStr: string): string {
  const p = dateStr.split('-').map(Number)
  if (p.length !== 3 || p.some(Number.isNaN)) return dateStr
  return new Intl.DateTimeFormat('es-AR', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(p[0], p[1] - 1, p[2]))
}

interface BookingInfo {
  id: string
  clientName: string
  clientPhone: string
  serviceName: string
  professionalName?: string
  date: string
  time: string
  status: string
  totalPrice?: number
}

interface PageProps {
  params: Promise<{ id: string }>
}

export default function CancelarTurnoPage({ params }: PageProps) {
  const resolvedParams = use(params)
  const id = resolvedParams.id

  const [booking, setBooking] = useState<BookingInfo | null>(null)
  const [loading, setLoading] = useState<boolean>(true)
  const [cancelling, setCancelling] = useState<boolean>(false)
  const [cancelled, setCancelled] = useState<boolean>(false)
  const [error, setError] = useState<string | null>(null)
  const reduceMotion = useReducedMotion()

  useEffect(() => {
    async function fetchBooking() {
      try {
        setLoading(true)
        const res = await fetch(`/api/bookings/${id}`)
        const data = await res.json()
        if (data.success && data.booking) {
          setBooking(data.booking)
          if (data.booking.status === 'CANCELLED' || data.booking.status === 'Cancelado') {
            setCancelled(true)
          }
        } else {
          setError(data.error || 'No encontramos el turno')
        }
      } catch (err) {
        console.error(err)
        setError('No pudimos consultar el turno. Revisá tu conexión e intentá de nuevo.')
      } finally {
        setLoading(false)
      }
    }

    if (id) {
      fetchBooking()
    }
  }, [id])

  const handleCancelBooking = async () => {
    setCancelling(true)
    setError(null)
    try {
      const res = await fetch(`/api/bookings/${id}`, {
        method: 'POST',
      })
      const data = await res.json()
      if (data.success) {
        setCancelled(true)
        if (booking) {
          setBooking({ ...booking, status: 'CANCELLED' })
        }
      } else {
        setError(data.error || 'No pudimos cancelar el turno. Probá de nuevo en un momento.')
      }
    } catch (err) {
      console.error(err)
      setError('No pudimos cancelar el turno. Revisá tu conexión e intentá de nuevo.')
    } finally {
      setCancelling(false)
    }
  }

  const row = (Icon: typeof User, label: string, value: React.ReactNode) => (
    <div className="flex items-start gap-3 py-3 first:pt-0 last:pb-0 border-t first:border-t-0 border-white/[0.08]">
      <Icon className="w-5 h-5 text-brand-400 mt-0.5 shrink-0" aria-hidden />
      <div>
        <dt className="text-sm text-zinc-300">{label}</dt>
        <dd className="text-base font-semibold text-zinc-50">{value}</dd>
      </div>
    </div>
  )

  return (
    <main
      style={brandStyle(mockTenant.primaryColor)}
      className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col items-center px-4 py-8 sm:py-12 relative overflow-hidden"
    >
      <div aria-hidden className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[320px] opacity-[0.1] blur-[120px] bg-brand-600 rounded-full pointer-events-none" />

      <div className="relative mb-6 text-center">
        <Link href="/" className="inline-flex items-center gap-2.5 min-h-11 text-zinc-200 hover:text-zinc-50 transition-colors">
          <span className="w-9 h-9 rounded-lg bg-brand-600 text-on-brand flex items-center justify-center">
            <Scissors className="w-4 h-4" aria-hidden />
          </span>
          <span className="font-display text-lg font-semibold">{mockTenant.name}</span>
        </Link>
      </div>

      <div className="relative w-full max-w-md">
        <div className="rounded-3xl bg-zinc-900/60 border border-white/[0.12] p-6 sm:p-8">
          {loading ? (
            <div className="py-10 flex flex-col items-center gap-4" role="status" aria-live="polite">
              <Loader2 className="w-8 h-8 text-brand-400 animate-spin" aria-hidden />
              <p className="text-base text-zinc-300">Buscando tu turno…</p>
              <div className="w-full space-y-2.5 pt-2" aria-hidden>
                <div className="h-5 rounded bg-white/[0.06] animate-pulse" />
                <div className="h-5 w-3/4 rounded bg-white/[0.06] animate-pulse" />
              </div>
            </div>
          ) : error && !booking ? (
            <div className="py-4 text-center space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-danger/10 border border-danger/30 text-danger flex items-center justify-center mx-auto">
                <XCircle className="w-7 h-7" aria-hidden />
              </div>
              <h1 className="font-display text-2xl font-semibold text-zinc-50">No encontramos tu turno</h1>
              <p className="text-base text-zinc-300">
                El enlace puede estar incompleto o el turno ya no existe. Si necesitás ayuda, escribinos por WhatsApp.
              </p>
              <Link
                href="/"
                className="inline-flex items-center justify-center gap-2 min-h-12 px-5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-base font-semibold text-zinc-50 transition-colors"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden />
                Volver al inicio
              </Link>
            </div>
          ) : cancelled ? (
            <motion.div
              initial={reduceMotion ? false : { opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              className="text-center space-y-5"
            >
              <div className="w-16 h-16 rounded-full bg-ok/15 border border-ok/40 text-ok flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-9 h-9" aria-hidden />
              </div>
              <div>
                <h1 className="font-display text-2xl font-semibold text-zinc-50">Tu turno fue cancelado</h1>
                <p className="text-base text-zinc-300 mt-2">Liberamos el horario para que lo use otra persona. ¡Gracias por avisar!</p>
              </div>

              {booking && (
                <dl className="rounded-2xl bg-zinc-950/60 border border-white/[0.08] p-4 text-left">
                  {row(User, 'A nombre de', booking.clientName)}
                  {row(Scissors, 'Servicio', booking.serviceName)}
                  {row(Calendar, 'Era el', <span className="inline-block first-letter:uppercase">{friendlyDate(booking.date)} · {booking.time} hs</span>)}
                </dl>
              )}

              <Link
                href="/"
                className="w-full min-h-12 px-4 rounded-xl bg-brand-600 hover:bg-brand-500 text-on-brand font-semibold text-base inline-flex items-center justify-center gap-2 transition-colors"
              >
                <Calendar className="w-5 h-5" aria-hidden />
                Reservar un nuevo turno
              </Link>
            </motion.div>
          ) : (
            <div className="space-y-6">
              <div className="text-center">
                <div className="w-14 h-14 rounded-2xl bg-danger/10 border border-danger/30 text-danger flex items-center justify-center mx-auto mb-3">
                  <AlertTriangle className="w-7 h-7" aria-hidden />
                </div>
                <h1 className="font-display text-2xl sm:text-3xl font-semibold text-zinc-50">¿Querés cancelar tu turno?</h1>
                <p className="text-base text-zinc-300 mt-2">Si cancelás, el horario queda libre para otra persona.</p>
              </div>

              {booking && (
                <dl className="rounded-2xl bg-zinc-950/60 border border-white/[0.08] p-4">
                  {row(User, 'A nombre de', booking.clientName)}
                  {row(Scissors, 'Servicio', booking.serviceName)}
                  {row(Clock, 'Día y hora', <span className="inline-block first-letter:uppercase">{friendlyDate(booking.date)} · {booking.time} hs</span>)}
                </dl>
              )}

              {error && (
                <div role="alert" className="p-3.5 rounded-xl bg-danger/10 border border-danger/40 text-sm text-zinc-100">
                  {error}
                </div>
              )}

              <div className="space-y-3">
                <button
                  type="button"
                  onClick={handleCancelBooking}
                  disabled={cancelling}
                  className="w-full min-h-14 px-6 rounded-xl bg-danger hover:brightness-110 text-zinc-950 font-semibold text-base flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60 disabled:cursor-wait"
                >
                  {cancelling ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" aria-hidden />
                      <span>Cancelando…</span>
                    </>
                  ) : (
                    <>
                      <XCircle className="w-5 h-5" aria-hidden />
                      <span>Sí, cancelar mi turno</span>
                    </>
                  )}
                </button>

                <Link
                  href="/"
                  className="w-full min-h-12 px-4 rounded-xl border border-white/[0.14] hover:border-white/30 text-zinc-100 text-base font-medium flex items-center justify-center gap-2 transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" aria-hidden />
                  <span>No, mantener mi turno</span>
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </main>
  )
}

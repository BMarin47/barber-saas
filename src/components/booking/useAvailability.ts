'use client'

import { useEffect, useRef, useState } from 'react'
import { getArgentinaNow } from '@/utils/generateTimeSlots'

/** Días que muestra el calendario de reservas. */
export const BOOKING_WINDOW_DAYS = 14

const REFRESH_MS = 15000

export interface Availability {
  /** Horarios ocupados por fecha (YYYY-MM-DD). Una fecha ausente no tiene ocupados. */
  bookedByDate: Record<string, string[]>
  /** Ya hubo una primera respuesta (correcta o con error). */
  loaded: boolean
  error: boolean
}

function getWindowRange(): { from: string; to: string } {
  const { year, month, day, dateStr } = getArgentinaNow()
  const last = new Date(Date.UTC(year, month - 1, day + BOOKING_WINDOW_DAYS - 1))
  return { from: dateStr, to: last.toISOString().slice(0, 10) }
}

/**
 * Trae de una sola vez los ocupados de todos los días visibles, apenas carga la página,
 * para que elegir un día no dependa de la red. Mientras `active`, se refresca en segundo
 * plano cada 15 s, al volver a la pestaña y al cambiar de día.
 */
export function useAvailability(
  tenantId: string,
  active: boolean,
  selectedDate: string,
  refreshKey: number
): Availability {
  const [state, setState] = useState<Availability>({ bookedByDate: {}, loaded: false, error: false })
  const lastRequest = useRef(0)
  const lastApplied = useRef(0)

  useEffect(() => {
    let cancelled = false

    const load = async () => {
      const request = ++lastRequest.current
      let booked: Record<string, string[]> | null = null
      try {
        const qs = new URLSearchParams({ ...getWindowRange(), tenantId })
        const res = await fetch(`/api/availability?${qs.toString()}`, { cache: 'no-store' })
        const data = await res.json()
        if (data?.success && data.bookedByDate) booked = data.bookedByDate
      } catch {
        // Se informa como error más abajo
      }
      // Una respuesta vieja nunca pisa a una más nueva
      if (request < lastApplied.current) return
      // Un fallo de una consulta ya reemplazada no se muestra: decide la que sigue en curso
      if (cancelled && !booked) return
      lastApplied.current = request
      setState((prev) =>
        booked
          ? { bookedByDate: booked, loaded: true, error: false }
          : { ...prev, loaded: true, error: true }
      )
    }

    load()
    if (!active) {
      return () => {
        cancelled = true
      }
    }

    const interval = setInterval(load, REFRESH_MS)
    window.addEventListener('focus', load)
    return () => {
      cancelled = true
      clearInterval(interval)
      window.removeEventListener('focus', load)
    }
  }, [tenantId, active, selectedDate, refreshKey])

  return state
}

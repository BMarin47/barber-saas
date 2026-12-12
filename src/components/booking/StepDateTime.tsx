'use client'

import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import {
  Calendar as CalendarIcon,
  Sun,
  Moon,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  Coffee,
  Info,
  Check,
} from 'lucide-react'
import { ServiceItem } from '@/types/booking'
import {
  generateTimeSlots,
  getTimeSlotsGrouped,
  getDayOfWeekFromDate,
  isBusinessOpen,
  getArgentinaNow,
  isPastDateArgentina,
  isPastTimeTodayArgentina,
} from '@/utils/generateTimeSlots'

interface StepDateTimeProps {
  service: ServiceItem
  selectedDate: string
  selectedTime: string
  onSelectDate: (date: string) => void
  onSelectTime: (time: string) => void
  onNext?: () => void
  onBack?: () => void
  tenantId?: string
  /** Aviso a mostrar arriba de los horarios (ej: el turno elegido fue tomado por otro cliente). */
  notice?: string
  /** Se incrementa para forzar una nueva consulta de disponibilidad (ej: tras un 409). */
  refreshKey?: number
}

interface DayOption {
  dateStr: string // YYYY-MM-DD
  dayName: string // "Lun", "Mar"
  dayNumber: number // 5, 6
  monthName: string // "Oct"
  isToday: boolean
  isTomorrow: boolean
  isSunday: boolean
  isOpen: boolean
  isPast: boolean
}

export const StepDateTime: React.FC<StepDateTimeProps> = ({
  service,
  selectedDate,
  selectedTime,
  onSelectDate,
  onSelectTime,
  tenantId,
  notice,
  refreshKey = 0,
}) => {
  const carouselRef = useRef<HTMLDivElement>(null)
  const timeSlotsRef = useRef<HTMLDivElement>(null)
  const [isCalendarCollapsed, setIsCalendarCollapsed] = useState<boolean>(false)
  // Horarios ya reservados (cupo = 1 por barbero). Se consulta al servidor y se refresca solo.
  const [bookedTimes, setBookedTimes] = useState<string[]>([])
  const [availabilityError, setAvailabilityError] = useState<boolean>(false)
  // Fecha para la que ya llegó la disponibilidad (mientras tanto se muestran horarios en carga)
  const [loadedFor, setLoadedFor] = useState<string>('')
  const reduceMotion = useReducedMotion()

  useEffect(() => {
    if (!selectedDate) return
    let cancelled = false

    const load = async () => {
      try {
        const qs = new URLSearchParams({
          date: selectedDate,
        })
        if (tenantId) qs.set('tenantId', tenantId)
        const res = await fetch(`/api/availability?${qs.toString()}`, { cache: 'no-store' })
        const data = await res.json()
        if (!cancelled && data?.success && Array.isArray(data.bookedTimes)) {
          setBookedTimes(data.bookedTimes)
          setAvailabilityError(false)
          setLoadedFor(selectedDate)
        } else if (!cancelled) {
          setAvailabilityError(true)
          setLoadedFor(selectedDate)
        }
      } catch {
        if (!cancelled) {
          setAvailabilityError(true)
          setLoadedFor(selectedDate)
        }
      }
    }

    load()
    const interval = setInterval(load, 15000)
    const onFocus = () => load()
    window.addEventListener('focus', onFocus)
    return () => {
      cancelled = true
      clearInterval(interval)
      window.removeEventListener('focus', onFocus)
    }
  }, [selectedDate, tenantId, refreshKey])

  // Auto-scroll interno al seleccionar un día válido
  const handleDaySelect = useCallback(
    (dateStr: string) => {
      onSelectDate(dateStr)
      setIsCalendarCollapsed(true)

      // Ejecutar scroll suave e inmediato hacia los horarios disponibles
      setTimeout(() => {
        timeSlotsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      }, 50)
    },
    [onSelectDate]
  )

  // Obtener fecha y hora actual en zona horaria Argentina (America/Argentina/Buenos_Aires, UTC-3)
  const argentinaNow = useMemo(() => getArgentinaNow(), [])
  const minDateArgentina = argentinaNow.dateStr

  // Generar los próximos 14 días con minDate anclado a HOY en Argentina
  const availableDays: DayOption[] = useMemo(() => {
    const days: DayOption[] = []
    const baseDate = new Date(argentinaNow.year, argentinaNow.month - 1, argentinaNow.day)

    const dayFormatter = new Intl.DateTimeFormat('es-AR', { weekday: 'short' })
    const monthFormatter = new Intl.DateTimeFormat('es-AR', { month: 'short' })

    for (let i = 0; i < 14; i++) {
      const d = new Date(baseDate)
      d.setDate(baseDate.getDate() + i)

      const year = d.getFullYear()
      const month = String(d.getMonth() + 1).padStart(2, '0')
      const day = String(d.getDate()).padStart(2, '0')
      const dateStr = `${year}-${month}-${day}`

      const dayOfWeek = d.getDay()
      const isSunday = dayOfWeek === 0
      const isPast = dateStr < minDateArgentina
      const open = !isPast && !isSunday

      const rawDayName = dayFormatter.format(d).replace('.', '')
      const dayName = rawDayName.charAt(0).toUpperCase() + rawDayName.slice(1)
      const rawMonth = monthFormatter.format(d).replace('.', '')
      const monthName = rawMonth.charAt(0).toUpperCase() + rawMonth.slice(1)

      days.push({
        dateStr,
        dayName,
        dayNumber: d.getDate(),
        monthName,
        isToday: dateStr === minDateArgentina,
        isTomorrow: i === 1,
        isSunday,
        isOpen: open,
        isPast,
      })
    }
    return days
  }, [argentinaNow, minDateArgentina])

  // Auto-seleccionar primer día abierto válido si ninguno está seleccionado o si se seleccionó uno cerrado/pasado
  useEffect(() => {
    const isSelectedInvalid =
      !selectedDate ||
      isPastDateArgentina(selectedDate) ||
      !isBusinessOpen(selectedDate)

    if (isSelectedInvalid && availableDays.length > 0) {
      const firstValidDay = availableDays.find((d) => d.isOpen)
      if (firstValidDay) {
        onSelectDate(firstValidDay.dateStr)
      }
    }
  }, [selectedDate, availableDays, onSelectDate])

  // Obtener turnos vigentes filtrados por zona horaria de Argentina
  const availableSlotsList = useMemo(() => {
    if (!selectedDate) return []
    return generateTimeSlots(selectedDate, true)
  }, [selectedDate])

  // Obtener slots agrupados por mañana y tarde
  const groupedSlots = useMemo(() => {
    if (!selectedDate) {
      return { morning: [], afternoon: [], all: [], isClosed: true }
    }
    return getTimeSlotsGrouped(selectedDate)
  }, [selectedDate])

  // Si el horario seleccionado ya venció o no está disponible en la fecha elegida, se resetea
  useEffect(() => {
    if (selectedTime && !availableSlotsList.includes(selectedTime)) {
      onSelectTime('')
    }
  }, [selectedDate, availableSlotsList, selectedTime, onSelectTime])

  // Si el horario elegido fue tomado por otro cliente mientras tanto, se deselecciona
  useEffect(() => {
    if (selectedTime && bookedTimes.includes(selectedTime)) {
      onSelectTime('')
    }
  }, [bookedTimes, selectedTime, onSelectTime])

  const scrollCarousel = useCallback((direction: 'left' | 'right') => {
    if (carouselRef.current) {
      const scrollAmount = direction === 'left' ? -240 : 240
      carouselRef.current.scrollBy({ left: scrollAmount, behavior: 'smooth' })
    }
  }, [])

  // Formato amigable de fecha
  const selectedDayInfo = availableDays.find((d) => d.dateStr === selectedDate)
  const friendlyDateText = selectedDayInfo
    ? `${selectedDayInfo.isToday ? 'Hoy, ' : selectedDayInfo.isTomorrow ? 'Mañana, ' : ''}${selectedDayInfo.dayName} ${selectedDayInfo.dayNumber} de ${selectedDayInfo.monthName}`
    : selectedDate

  const dayOfWeekNumber = selectedDate ? getDayOfWeekFromDate(selectedDate) : -1
  const isSaturday = dayOfWeekNumber === 6
  const isSunday = dayOfWeekNumber === 0
  const isToday = selectedDate === minDateArgentina
  const allTodaySlotsPassed = isToday && availableSlotsList.length === 0

  const loadingSlots = !!selectedDate && loadedFor !== selectedDate

  const renderSlots = (slots: string[]) => (
    <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-2.5">
      {slots.map((timeSlot) => {
        const isSelected = selectedTime === timeSlot
        const isPast = isPastTimeTodayArgentina(timeSlot, selectedDate)
        const isBooked = !isPast && bookedTimes.includes(timeSlot)
        const isBlocked = isPast || isBooked

        return (
          <motion.button
            key={timeSlot}
            type="button"
            disabled={isBlocked}
            aria-pressed={isSelected}
            aria-label={`${timeSlot} horas${isBooked ? ', ocupado' : isPast ? ', ya pasó' : ''}`}
            onClick={() => !isBlocked && onSelectTime(timeSlot)}
            whileTap={!isBlocked && !reduceMotion ? { scale: 0.96 } : undefined}
            className={`min-h-12 px-2 py-2 rounded-xl text-base font-semibold transition-colors border flex flex-col items-center justify-center leading-tight ${
              isPast
                ? 'text-zinc-600 bg-transparent border-white/[0.05] line-through cursor-not-allowed'
                : isBooked
                ? 'text-zinc-400 bg-zinc-900/60 border-danger/30 cursor-not-allowed'
                : isSelected
                ? 'bg-brand-600 text-on-brand border-brand-400 ring-2 ring-brand-400/50 cursor-pointer'
                : 'bg-white/[0.04] border-white/[0.14] text-zinc-50 hover:border-brand-400 hover:bg-white/[0.07] cursor-pointer'
            }`}
          >
            <span className={`inline-flex items-center gap-1 ${isBooked ? 'line-through' : ''}`}>
              {isSelected && <Check className="w-4 h-4 stroke-[3]" aria-hidden />}
              {timeSlot}
            </span>
            {isBooked && <span className="text-xs font-medium text-danger no-underline">Ocupado</span>}
          </motion.button>
        )
      })}
    </div>
  )

  const slotsSkeleton = (
    <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-2.5" aria-busy="true" aria-label="Cargando horarios">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="min-h-12 rounded-xl bg-white/[0.05] animate-pulse" />
      ))}
    </div>
  )

  return (
    <div className="space-y-6">
      <p className="text-sm text-zinc-300">
        Turno de <strong className="text-zinc-50">{service.duration} min</strong> para{' '}
        <strong className="text-zinc-50">{service.name}</strong>. Horario de Argentina.
      </p>

      {/* Día elegido (se compacta en celular una vez elegido) */}
      {isCalendarCollapsed && (
        <button
          type="button"
          onClick={() => setIsCalendarCollapsed(false)}
          className="sm:hidden w-full min-h-14 p-3 rounded-2xl bg-zinc-900/60 border border-brand-500/40 flex items-center justify-between gap-3 text-left"
        >
          <span className="flex items-center gap-3">
            <span className="w-9 h-9 rounded-xl bg-brand-600/20 border border-brand-500/30 flex items-center justify-center text-brand-400">
              <CalendarIcon className="w-4 h-4" aria-hidden />
            </span>
            <span>
              <span className="block text-sm text-zinc-300">Día elegido</span>
              <span className="block text-base font-semibold text-zinc-50 capitalize">{friendlyDateText}</span>
            </span>
          </span>
          <span className="text-sm font-medium text-brand-300">Cambiar</span>
        </button>
      )}

      {/* Selector de días */}
      <div className={`${isCalendarCollapsed ? 'hidden sm:block' : 'block'} space-y-3`}>
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-base font-semibold text-zinc-50">¿Qué día venís?</h3>
          <div className="hidden sm:flex items-center gap-2">
            {(['left', 'right'] as const).map((dir) => (
              <button
                key={dir}
                type="button"
                onClick={() => scrollCarousel(dir)}
                aria-label={dir === 'left' ? 'Días anteriores' : 'Próximos días'}
                className="w-11 h-11 rounded-xl bg-zinc-900/60 border border-white/[0.1] hover:border-white/30 text-zinc-300 flex items-center justify-center cursor-pointer"
              >
                {dir === 'left' ? <ChevronLeft className="w-5 h-5" aria-hidden /> : <ChevronRight className="w-5 h-5" aria-hidden />}
              </button>
            ))}
          </div>
        </div>

        <div ref={carouselRef} className="flex items-stretch gap-2.5 overflow-x-auto pb-3 pt-1 -mx-1 px-1 scroll-smooth snap-x snap-mandatory">
          {availableDays.map((d) => {
            const isSelected = selectedDate === d.dateStr
            const isDisabled = d.isPast || !d.isOpen
            const tag = d.isPast ? 'Pasó' : d.isSunday ? 'Cerrado' : d.isToday ? 'Hoy' : d.isTomorrow ? 'Mañana' : d.monthName

            return (
              <button
                key={d.dateStr}
                type="button"
                disabled={isDisabled}
                aria-pressed={isSelected}
                onClick={() => !isDisabled && handleDaySelect(d.dateStr)}
                className={`snap-start shrink-0 w-[76px] sm:w-24 min-h-[92px] py-2.5 px-1 rounded-2xl flex flex-col items-center justify-center gap-0.5 border transition-colors ${
                  isDisabled
                    ? 'bg-transparent border-white/[0.06] text-zinc-600 cursor-not-allowed'
                    : isSelected
                    ? 'bg-brand-600 border-brand-400 text-on-brand ring-2 ring-brand-400/50 cursor-pointer'
                    : 'bg-white/[0.04] border-white/[0.14] text-zinc-50 hover:border-brand-400 cursor-pointer'
                }`}
              >
                <span className={`text-xs font-semibold uppercase tracking-wide ${isDisabled ? '' : isSelected ? 'opacity-90' : d.isToday || d.isTomorrow ? 'text-brand-300' : 'text-zinc-400'}`}>
                  {tag}
                </span>
                <span className="text-sm font-medium">{d.dayName}</span>
                <span className="text-2xl font-bold leading-none">{d.dayNumber}</span>
              </button>
            )
          })}
        </div>
        <p className="text-sm text-zinc-400">Los días apagados son días en los que no atendemos.</p>
      </div>

      {/* Horarios */}
      <motion.div
        key={selectedDate}
        ref={timeSlotsRef}
        initial={reduceMotion ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, ease: 'easeOut' }}
        className="space-y-5 pt-2 scroll-mt-24"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h3 className="text-base font-semibold text-zinc-50">
            Horarios para <span className="capitalize">{friendlyDateText}</span>
          </h3>
          <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-zinc-300" aria-label="Referencias">
            <li className="inline-flex items-center gap-1.5"><span className="w-3.5 h-3.5 rounded bg-white/[0.04] border border-white/[0.3]" aria-hidden />Libre</li>
            <li className="inline-flex items-center gap-1.5"><span className="w-3.5 h-3.5 rounded bg-brand-600" aria-hidden />Elegido</li>
            <li className="inline-flex items-center gap-1.5"><span className="w-3.5 h-3.5 rounded bg-zinc-900 border border-danger/50" aria-hidden />Ocupado</li>
          </ul>
        </div>

        {notice && (
          <div role="alert" className="p-3.5 rounded-2xl bg-danger/10 border border-danger/40 text-sm text-zinc-100 flex items-start gap-2.5">
            <AlertCircle className="w-5 h-5 text-danger shrink-0" aria-hidden />
            <span>{notice}</span>
          </div>
        )}
        {availabilityError && (
          <div className="p-3.5 rounded-2xl bg-brand-600/10 border border-brand-500/30 text-sm text-zinc-200 flex items-start gap-2.5">
            <AlertCircle className="w-5 h-5 text-brand-400 shrink-0" aria-hidden />
            <span>No pudimos actualizar la disponibilidad en vivo. Si un horario ya estuviera ocupado, te avisamos al confirmar.</span>
          </div>
        )}

        {allTodaySlotsPassed && (
          <div className="p-4 rounded-2xl bg-zinc-900/60 border border-white/[0.1] text-zinc-200 flex items-start gap-3">
            <Info className="w-5 h-5 text-brand-400 shrink-0 mt-0.5" aria-hidden />
            <div className="text-sm space-y-1">
              <p className="font-semibold text-base text-zinc-50">Ya no quedan turnos para hoy ({argentinaNow.timeStr} hs)</p>
              <p className="text-zinc-300">Elegí otro día arriba para ver los horarios disponibles.</p>
            </div>
          </div>
        )}

        {isSunday && (
          <div className="p-6 rounded-2xl bg-zinc-900/40 border border-white/[0.1] text-center space-y-2">
            <AlertCircle className="w-8 h-8 text-zinc-400 mx-auto" aria-hidden />
            <h4 className="text-base font-semibold text-zinc-50">Los domingos estamos cerrados</h4>
            <p className="text-sm text-zinc-300">Elegí un día de lunes a sábado.</p>
          </div>
        )}

        {!isSunday && !allTodaySlotsPassed && (
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-zinc-200">
              <Sun className="w-4 h-4 text-brand-400" aria-hidden />
              <span>Mañana</span>
              <span className="font-normal text-zinc-400">· 09:00 a 13:00</span>
            </div>
            {loadingSlots ? slotsSkeleton : renderSlots(groupedSlots.morning)}
          </div>
        )}

        {!isSunday && !isSaturday && !allTodaySlotsPassed && (
          <div className="space-y-2.5 pt-1">
            <div className="flex items-center gap-2 text-sm font-semibold text-zinc-200">
              <Moon className="w-4 h-4 text-brand-400" aria-hidden />
              <span>Tarde</span>
              <span className="font-normal text-zinc-400">· 17:00 a 21:00</span>
            </div>
            {loadingSlots ? slotsSkeleton : renderSlots(groupedSlots.afternoon)}
          </div>
        )}

        {isSaturday && (
          <div className="p-4 rounded-2xl bg-zinc-900/40 border border-white/[0.1] flex items-center gap-3 text-sm text-zinc-300">
            <Coffee className="w-5 h-5 text-brand-400 shrink-0" aria-hidden />
            <span><strong className="text-zinc-50">Los sábados por la tarde no atendemos.</strong> Horario de 09:00 a 13:00 hs.</span>
          </div>
        )}
      </motion.div>
    </div>
  )
}

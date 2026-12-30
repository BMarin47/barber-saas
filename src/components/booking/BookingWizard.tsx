'use client'

import React, { useState, useCallback, useEffect, useRef, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Scissors, Calendar, CheckCircle2 } from 'lucide-react'
import {
  TenantInfo,
  ServiceItem,
  ClientDetails,
} from '@/types/booking'
import { StepServiceAndProfessional } from './StepServiceAndProfessional'
import { StepDateTime } from './StepDateTime'
import { StepPanel } from './StepPanel'
import { useAvailability } from './useAvailability'
import { BookingNotSavedError, StepConfirmation } from './StepConfirmation'
import { BookingSuccessTicket } from './BookingSuccessTicket'
import { PaymentBrickPanel } from './PaymentBrickPanel'
import { calculateTotal, normalizePaymentMethod, PAYMENT_METHOD_CASH, PAYMENT_METHOD_MP } from '@/lib/pricing'
import { resolveSupabaseBrowserClient } from '@/lib/supabase/client'
import {
  getStoredGoogleProfile,
  GOOGLE_AUTH_EVENT,
  type GoogleUserProfile,
} from '@/components/auth/GoogleSignInButton'

interface BookingWizardProps {
  tenant: TenantInfo
  services: ServiceItem[]
}

const STORAGE_KEY = 'barberSaaS_clientData'

export const BookingWizard: React.FC<BookingWizardProps> = ({
  tenant,
  services,
}) => {
  // Active accordion panel: only 1 panel expanded at a time (UX Cero Scroll)
  const [activePanel, setActivePanel] = useState<number>(1)
  const [selectedService, setSelectedService] = useState<ServiceItem | null>(null)
  const [selectedDate, setSelectedDate] = useState<string>('')
  const [selectedTime, setSelectedTime] = useState<string>('')
  const [client, setClient] = useState<ClientDetails>({
    name: '',
    phone: '',
    email: '',
    notes: '',
  })
  const [hasAutofilledData, setHasAutofilledData] = useState<boolean>(false)
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<string>(PAYMENT_METHOD_CASH)
  const [paymentLink, setPaymentLink] = useState<string | null>(null)
  const [confirmStatus, setConfirmStatus] = useState<'idle' | 'processing' | 'success'>('idle')
  const [isSuccess, setIsSuccess] = useState<boolean>(false)
  const [confirmedBookingCode, setConfirmedBookingCode] = useState<string>('')
  const [mpPublicKey, setMpPublicKey] = useState<string | null>(null)
  const [brick, setBrick] = useState<{ bookingId: string; preferenceId: string | null; amount: number } | null>(null)
  const [slotNotice, setSlotNotice] = useState<string>('')
  const [refreshKey, setRefreshKey] = useState<number>(0)
  const availability = useAvailability(
    tenant.id,
    activePanel === 2 && !!selectedService && !isSuccess,
    selectedDate,
    refreshKey
  )

  // Public Key de Mercado Pago para habilitar el Payment Brick embebido
  useEffect(() => {
    fetch('/api/payments/config')
      .then((r) => r.json())
      .then((d) => setMpPublicKey(d?.enabled ? d.publicKey : null))
      .catch(() => setMpPublicKey(null))
  }, [])

  // Panel DOM refs for smart auto-scroll
  const panel1Ref = useRef<HTMLDivElement>(null)
  const panel2Ref = useRef<HTMLDivElement>(null)
  const panel3Ref = useRef<HTMLDivElement>(null)
  const isInitialMountRef = useRef<boolean>(true)

  // Fijar estrictamente la vista en la parte superior al cargar la página
  useEffect(() => {
    if (typeof window !== 'undefined') {
      if ('scrollRestoration' in window.history) {
        window.history.scrollRestoration = 'manual'
      }
      window.scrollTo(0, 0)
    }
  }, [])

  // Auto-scroll inteligente sólo cuando el usuario avanza o cambia de paso (nunca en el montaje inicial)
  useEffect(() => {
    if (isInitialMountRef.current) {
      isInitialMountRef.current = false
      return
    }
    const panels = [panel1Ref, panel2Ref, panel3Ref]
    const target = panels[activePanel - 1]?.current
    if (target) {
      const timer = setTimeout(() => {
        const isMobile = typeof window !== 'undefined' && window.innerWidth < 768
        target.scrollIntoView({
          behavior: 'smooth',
          block: isMobile ? 'center' : 'start',
        })
      }, 90)
      return () => clearTimeout(timer)
    }
  }, [activePanel])

  // Auto-completar nombre y email si el cliente inició sesión con Google (Supabase Auth o sesión local integrada)
  useEffect(() => {
    let isMounted = true
    let unsubscribe: (() => void) | null = null

    const applyProfile = (profile: GoogleUserProfile | null) => {
      if (!isMounted || !profile) return
      if (profile.name || profile.email) {
        setHasAutofilledData(true)
        setClient((prev) => ({
          ...prev,
          name: profile.name || prev.name,
          email: profile.email || prev.email,
        }))
      }
    }

    const storedProfile = getStoredGoogleProfile()
    if (storedProfile) {
      applyProfile(storedProfile)
    }

    const handleCustomAuth = (e: Event) => {
      const customEvent = e as CustomEvent<GoogleUserProfile | null>
      applyProfile(customEvent.detail ?? getStoredGoogleProfile())
    }
    window.addEventListener(GOOGLE_AUTH_EVENT, handleCustomAuth)

    const applySessionUser = (user: { email?: string; user_metadata?: Record<string, string> } | null) => {
      if (!isMounted || !user) return
      const meta = user.user_metadata || {}
      const googleName =
        meta.full_name ||
        meta.name ||
        [meta.given_name, meta.family_name].filter(Boolean).join(' ') ||
        ''
      const googleEmail = user.email || meta.email || ''
      if (googleName || googleEmail) {
        applyProfile({ name: googleName, email: googleEmail })
      }
    }

    resolveSupabaseBrowserClient().then((supabase) => {
      if (!isMounted || !supabase) return
      supabase.auth
        .getSession()
        .then(({ data: { session } }) => {
          applySessionUser((session?.user as never) ?? null)
        })
        .catch(() => {})
      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange((_event, session) => {
        applySessionUser((session?.user as never) ?? null)
      })
      unsubscribe = () => subscription.unsubscribe()
    })

    return () => {
      isMounted = false
      window.removeEventListener(GOOGLE_AUTH_EVENT, handleCustomAuth)
      unsubscribe?.()
    }
  }, [])

  // "Memoria Inteligente" (Auto-fill) from localStorage
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const saved = localStorage.getItem(STORAGE_KEY)
        if (saved) {
          const parsed = JSON.parse(saved)
          if (parsed && typeof parsed === 'object') {
            if (parsed.name || parsed.phone) {
              setHasAutofilledData(true)
              setClient((prev) => ({
                ...prev,
                name: parsed.name || prev.name,
                phone: parsed.phone || prev.phone,
                email: parsed.email || prev.email,
              }))
            }
          }
        }
      } catch (err) {
        console.error('Error loading client data from localStorage:', err)
      }
    }, 0)

    return () => clearTimeout(timer)
  }, [])

  // Paso 1: Salto instantáneo (Zero Delay) al tocar servicio -> directo a Fecha y Hora
  // Al tocar un servicio se marca como elegido y, tras un instante breve, se pasa a Día y horario
  const advanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => {
    if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current)
  }, [])
  const handleSelectService = useCallback((service: ServiceItem) => {
    setSelectedService(service)
    if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current)
    advanceTimerRef.current = setTimeout(() => setActivePanel(2), 260)
  }, [])

  // Step 2 Date & Time
  const handleSelectDate = useCallback((date: string) => {
    setSelectedDate(date)
  }, [])

  // Paso 2: Salto instantáneo (Zero Delay) al hacer clic en un horario
  const handleSelectTime = useCallback((time: string) => {
    setSelectedTime(time)
    setActivePanel(3)
  }, [])

  const handleChangeClient = useCallback((field: keyof ClientDetails, value: string) => {
    setClient((prev) => {
      const updated = { ...prev, [field]: value }
      try {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({
            name: updated.name,
            phone: updated.phone,
            email: updated.email,
          })
        )
      } catch {
        // ignore
      }
      return updated
    })
  }, [])

  const canOpenPanel = useCallback(
    (panelNum: number): boolean => {
      if (panelNum === 1) return true
      if (panelNum === 2) return !!selectedService
      if (panelNum === 3)
        return (
          !!selectedService &&
          !!selectedDate &&
          !!selectedTime
        )
      return false
    },
    [selectedService, selectedDate, selectedTime]
  )

  const handleTogglePanel = useCallback(
    (panelNum: number) => {
      if (panelNum === activePanel) {
        // Only 1 panel expanded at a time, keep active
        return
      }
      if (canOpenPanel(panelNum)) {
        setActivePanel(panelNum)
      }
    },
    [activePanel, canOpenPanel]
  )

  const handleConfirmBooking = useCallback(
    async (phoneWithPrefix?: string, paymentMethod?: string): Promise<string> => {
      const effectivePaymentMethod = normalizePaymentMethod(paymentMethod || selectedPaymentMethod)
      setSelectedPaymentMethod(effectivePaymentMethod)
      setSlotNotice('')

      const phone = client.phone
      const fullPhone = phoneWithPrefix || '549' + phone.replace(/\D/g, '')

      try {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({
            name: client.name,
            phone: client.phone,
            email: client.email,
          })
        )
      } catch {
        // ignore
      }

      let res: Response
      try {
        res = await fetch('/api/bookings', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            tenantId: tenant.id,
            serviceName: selectedService?.name,
            date: selectedDate,
            time: selectedTime,
            clientName: client.name,
            clientPhone: fullPhone,
            clientEmail: client.email,
            clientNotes: client.notes,
            paymentMethod: effectivePaymentMethod,
            // Sólo informativo: el servidor recalcula el total por su cuenta.
            totalPrice: calculateTotal(selectedService?.price || 0),
          }),
        })
      } catch {
        throw new Error('No pudimos conectar con el servidor. Revisá tu conexión e intentá de nuevo.')
      }

      const data = await res.json().catch(() => ({}))

      if (res.status === 409) {
        // Otro cliente reservó ese horario antes: volver a elegir horario con disponibilidad fresca
        const msg = 'Ese horario acaba de ser reservado por otra persona. Elegí otro horario disponible.'
        setSlotNotice(msg)
        setSelectedTime('')
        setRefreshKey((k) => k + 1)
        setActivePanel(2)
        throw new Error(msg)
      }

      if (data.code === 'NOT_SAVED') throw new BookingNotSavedError()

      if (!res.ok || !data.bookingId) {
        throw new Error(data.error || 'No se pudo guardar la reserva. Intentá nuevamente.')
      }

      const bookingId: string = data.bookingId

      // Si el cliente seleccionó Mercado Pago, generar la preferencia de pago.
      // El monto lo toma el servidor desde la reserva guardada (valor total).
      let preferenceId: string | null = null
      if (effectivePaymentMethod === PAYMENT_METHOD_MP) {
        try {
          const mpRes = await fetch('/api/payments/create-preference', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ bookingId, tenantSlug: tenant.slug }),
          })
          if (mpRes.ok) {
            const mpData = await mpRes.json()
            if (mpData.success && mpData.initPoint) {
              setPaymentLink(mpData.initPoint)
            }
            if (mpData.success && mpData.preferenceId) preferenceId = mpData.preferenceId
          }
        } catch (mpErr) {
          console.warn('Error al conectar con Mercado Pago:', mpErr)
        }
      }

      // Con Public Key disponible, se muestra el Payment Brick antes del ticket final.
      if (effectivePaymentMethod === PAYMENT_METHOD_MP && mpPublicKey) {
        setBrick({ bookingId, preferenceId, amount: data.total ?? calculateTotal(selectedService?.price || 0) })
      }

      setRefreshKey((k) => k + 1)
      setConfirmedBookingCode(bookingId)
      setIsSuccess(true)
      return bookingId
    },
    [
      client,
      tenant.id,
      tenant.slug,
      selectedService,
      selectedDate,
      selectedTime,
      selectedPaymentMethod,
      mpPublicKey,
    ]
  )

  const handleReset = useCallback(() => {
    setActivePanel(1)
    setSelectedService(null)
    setSelectedDate('')
    setSelectedTime('')
    setClient({ name: '', phone: '', email: '', notes: '' })
    setSelectedPaymentMethod(PAYMENT_METHOD_CASH)
    setPaymentLink(null)
    setBrick(null)
    setConfirmStatus('idle')
    setIsSuccess(false)
  }, [])

  // Format currency
  const formatPrice = useCallback(
    (price: number) => {
      return new Intl.NumberFormat('es-AR', {
        style: 'currency',
        currency: tenant.currency === 'USD' ? 'USD' : 'ARS',
        maximumFractionDigits: 0,
      }).format(price)
    },
    [tenant.currency]
  )

  // Format friendly date for closed Panel 2 summary (e.g. "Hoy, 7 Oct" or "Mié 7 Oct")
  const friendlyDateSummary = useMemo(() => {
    if (!selectedDate) return ''
    try {
      const parts = selectedDate.split('-').map(Number)
      if (parts.length !== 3) return selectedDate
      const [year, month, day] = parts
      const dateObj = new Date(year, month - 1, day)
      const today = new Date()
      const isToday =
        today.getFullYear() === year &&
        today.getMonth() === month - 1 &&
        today.getDate() === day
      const tomorrow = new Date(today)
      tomorrow.setDate(today.getDate() + 1)
      const isTomorrow =
        tomorrow.getFullYear() === year &&
        tomorrow.getMonth() === month - 1 &&
        tomorrow.getDate() === day

      const weekday = new Intl.DateTimeFormat('es-AR', { weekday: 'short' })
        .format(dateObj)
        .replace('.', '')
      const monthName = new Intl.DateTimeFormat('es-AR', { month: 'short' })
        .format(dateObj)
        .replace('.', '')

      const capWeekday = weekday.charAt(0).toUpperCase() + weekday.slice(1)
      const capMonth = monthName.charAt(0).toUpperCase() + monthName.slice(1)

      const prefix = isToday ? 'Hoy, ' : isTomorrow ? 'Mañana, ' : `${capWeekday} `
      return `${prefix}${day} ${capMonth}`
    } catch {
      return selectedDate
    }
  }, [selectedDate])

  const isStep1Complete = !!selectedService
  const isStep2Complete = !!selectedDate && !!selectedTime
  const isStep3Complete = !!client.name && !!client.phone

  return (
    <div className="w-full max-w-4xl mx-auto px-3 sm:px-6 py-4 sm:py-6">
      <AnimatePresence mode="wait">
        {isSuccess && brick && mpPublicKey ? (
          <motion.div key="payment-brick" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
            <PaymentBrickPanel
              bookingId={brick.bookingId}
              amount={brick.amount}
              publicKey={mpPublicKey}
              preferenceId={brick.preferenceId}
              payerEmail={client.email || undefined}
              onPaid={() => setBrick(null)}
              onPending={() => setBrick(null)}
            />
          </motion.div>
        ) : isSuccess && selectedService ? (
          <motion.div
            key="success-ticket"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
          >
            <BookingSuccessTicket
              tenant={tenant}
              service={selectedService}
              date={selectedDate}
              time={selectedTime}
              client={client}
              bookingCode={confirmedBookingCode}
              paymentMethod={selectedPaymentMethod}
              paymentLink={paymentLink}
              onReset={handleReset}
              currency={tenant.currency}
            />
          </motion.div>
        ) : (
          <div className="rounded-3xl bg-zinc-900/40 border border-white/[0.08] shadow-2xl overflow-hidden divide-y divide-white/[0.06]">
            <StepPanel
              n={1}
              title="Elegí tu servicio"
              icon={Scissors}
              active={activePanel === 1}
              complete={isStep1Complete}
              enabled
              hint="Elegí qué te querés hacer"
              summary={selectedService && (
                <>
                  <span className="font-medium text-zinc-100">{selectedService.name}</span>
                  <span className="text-zinc-400"> · {formatPrice(selectedService.price)}</span>
                </>
              )}
              onToggle={() => handleTogglePanel(1)}
              panelRef={panel1Ref}
            >
              <StepServiceAndProfessional
                services={services}
                selectedService={selectedService}
                onSelectService={handleSelectService}
                currency={tenant.currency}
              />
            </StepPanel>

            <StepPanel
              n={2}
              title="Día y horario"
              icon={Calendar}
              active={activePanel === 2 && !!selectedService}
              complete={isStep2Complete}
              enabled={canOpenPanel(2)}
              hint={canOpenPanel(2) ? 'Elegí el día y la hora de tu turno' : 'Primero elegí un servicio'}
              summary={
                <>
                  <span className="font-medium text-zinc-100">{friendlyDateSummary}</span>
                  <span className="text-brand-300 font-semibold"> · {selectedTime} hs</span>
                </>
              }
              onToggle={() => handleTogglePanel(2)}
              panelRef={panel2Ref}
            >
              {selectedService && (
                <StepDateTime
                  service={selectedService}
                  selectedDate={selectedDate}
                  selectedTime={selectedTime}
                  onSelectDate={handleSelectDate}
                  onSelectTime={handleSelectTime}
                  notice={slotNotice}
                  availability={availability}
                />
              )}
            </StepPanel>

            <StepPanel
              n={3}
              title="Tus datos y confirmación"
              icon={CheckCircle2}
              active={activePanel === 3 && !!selectedService && !!selectedDate && !!selectedTime}
              complete={isStep3Complete}
              enabled={canOpenPanel(3)}
              hint={canOpenPanel(3) ? 'Completá tus datos para confirmar' : 'Primero elegí servicio, día y horario'}
              summary={
                <>
                  <span className="font-medium text-zinc-100">{client.name}</span>
                  <span className="text-zinc-400"> · {client.phone}</span>
                </>
              }
              onToggle={() => handleTogglePanel(3)}
              panelRef={panel3Ref}
            >
              {selectedService && selectedDate && selectedTime && (
                <StepConfirmation
                  tenant={tenant}
                  service={selectedService}
                  date={selectedDate}
                  time={selectedTime}
                  client={client}
                  onChangeClient={handleChangeClient}
                  onConfirmBooking={handleConfirmBooking}
                  currency={tenant.currency}
                  paymentMethod={selectedPaymentMethod}
                  onSelectPaymentMethod={setSelectedPaymentMethod}
                  confirmStatus={confirmStatus}
                  setConfirmStatus={setConfirmStatus}
                  hasAutofilledData={hasAutofilledData}
                  embeddedPayment={!!mpPublicKey}
                />
              )}
            </StepPanel>
          </div>
        )}
      </AnimatePresence>
    </div>
  )
}

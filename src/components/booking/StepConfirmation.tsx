'use client'

import React, { useState, useCallback, useMemo, useEffect } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import {
  Calendar,
  Clock,
  User,
  Scissors,
  MapPin,
  MessageCircle,
  CheckCircle2,
  Mail,
  FileText,
  Shield,
  Loader2,
  Banknote,
  CreditCard,
} from 'lucide-react'
import {
  TenantInfo,
  ServiceItem,
  ClientDetails,
} from '@/types/booking'
import {
  calculateTotal,
  PAYMENT_METHOD_CASH,
  PAYMENT_METHOD_MP,
  MERCADOPAGO_ENABLED,
} from '@/lib/pricing'
import { GoogleSignInButton, type GoogleUserProfile } from '@/components/auth/GoogleSignInButton'

/** El servidor no pudo guardar la reserva: se ofrece pedir el turno por WhatsApp. */
export class BookingNotSavedError extends Error {
  constructor() {
    super('No pudimos guardar tu reserva, así que el turno todavía no está confirmado. Probá de nuevo en un momento o pedilo por WhatsApp.')
    this.name = 'BookingNotSavedError'
  }
}

interface StepConfirmationProps {
  tenant: TenantInfo
  service: ServiceItem
  date: string // YYYY-MM-DD
  time: string // HH:MM
  client: ClientDetails
  onChangeClient: (field: keyof ClientDetails, value: string) => void
  onConfirmBooking: (fullPhone?: string, paymentMethod?: string) => Promise<string>
  onBack?: () => void
  currency?: string
  paymentMethod: string
  onSelectPaymentMethod: (method: string) => void
  confirmStatus: 'idle' | 'processing' | 'success'
  setConfirmStatus: (status: 'idle' | 'processing' | 'success') => void
  registerConfirmAction?: (fn: () => void) => void
  hasAutofilledData?: boolean
  /** Si es true, el pago con Mercado Pago usa el Payment Brick embebido (no se abre WhatsApp antes de pagar). */
  embeddedPayment?: boolean
}

export const StepConfirmation: React.FC<StepConfirmationProps> = ({
  tenant,
  service,
  date,
  time,
  client,
  onChangeClient,
  onConfirmBooking,
  currency = 'ARS',
  paymentMethod,
  onSelectPaymentMethod,
  confirmStatus,
  setConfirmStatus,
  registerConfirmAction,
  hasAutofilledData = false,
  embeddedPayment = false,
}) => {
  const [errors, setErrors] = useState<{ name?: string; phone?: string; paymentMethod?: string }>({})
  const [submitError, setSubmitError] = useState<string>('')
  const [offerWhatsApp, setOfferWhatsApp] = useState<boolean>(false)
  const reduceMotion = useReducedMotion()

  const handleGoogleUser = useCallback(
    (profile: GoogleUserProfile | null) => {
      if (!profile) return
      if (profile.name && !client.name.trim()) {
        onChangeClient('name', profile.name)
      }
      if (profile.email && !client.email.trim()) {
        onChangeClient('email', profile.email)
      }
    },
    [client.name, client.email, onChangeClient]
  )

  // Preseleccionar pago en local por defecto para permitir el flujo de 3 clics sin fricción
  useEffect(() => {
    if (!paymentMethod || (!MERCADOPAGO_ENABLED && paymentMethod !== PAYMENT_METHOD_CASH)) {
      onSelectPaymentMethod(PAYMENT_METHOD_CASH)
    }
  }, [paymentMethod, onSelectPaymentMethod])

  const total = useMemo(() => calculateTotal(service.price), [service.price])

  // Format date nicely: "Miércoles 7 de Octubre, 2026"
  const formattedDate = useMemo(() => {
    if (!date) return ''
    const parts = date.split('-')
    if (parts.length !== 3) return date
    const d = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]))
    return new Intl.DateTimeFormat('es-AR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(d)
  }, [date])

  // Número de WhatsApp del negocio (con el de siempre como respaldo si no está cargado)
  const TARGET_WHATSAPP_NUMBER = (tenant.whatsappNumber || '5492604654255').replace(/\D/g, '')

  // Format date to strictly DD/MM/YYYY
  const formatDDMMYYYY = useCallback((dateStr: string): string => {
    if (!dateStr) return ''
    const parts = dateStr.split('-')
    if (parts.length === 3) {
      const [year, month, day] = parts
      return `${day.padStart(2, '0')}/${month.padStart(2, '0')}/${year}`
    }
    return dateStr
  }, [])

  // Format price to e.g. "$15.000"
  const formatPrice = useCallback((price: number) => {
    return new Intl.NumberFormat('es-AR', {
      style: 'currency',
      currency: currency === 'USD' ? 'USD' : 'ARS',
      maximumFractionDigits: 0,
    }).format(price)
  }, [currency])

  // Validate form
  const validate = useCallback(() => {
    const errs: { name?: string; phone?: string; paymentMethod?: string } = {}
    if (!client.name.trim()) {
      errs.name = 'Escribí tu nombre y apellido.'
    }
    const cleanDigits = client.phone.replace(/\D/g, '')
    if (!cleanDigits) {
      errs.phone = 'Escribí tu número de WhatsApp para avisarte del turno.'
    } else if (cleanDigits.length < 6) {
      errs.phone = 'Revisá el número: tiene que incluir el código de área (ej: 260 465 4255).'
    }
    if (!paymentMethod.trim()) {
      errs.paymentMethod = 'Elegí cómo vas a pagar.'
    }
    setErrors(errs)
    return Object.keys(errs).length === 0
  }, [client.name, client.phone, paymentMethod])

  // Build the preformatted WhatsApp URL with dynamic cancellation link
  const buildWhatsAppUrl = useCallback((bookingId: string) => {
    const formattedDateDDMMYYYY = formatDDMMYYYY(date)
    const formattedPrice = formatPrice(total)

    const baseUrl = typeof window !== 'undefined' && window.location.origin
      ? window.location.origin
      : 'https://barber-saas-nu.vercel.app'

    const cancellationUrl = `${baseUrl}/cancelar/${bookingId}`

    const message = [
      'Hola, quiero confirmar mi reserva en la barbería.',
      `👤 Cliente: ${client.name.trim()}`,
      `✂️ Servicio: ${service.name} - ${formattedPrice}`,
      `📅 Fecha: ${formattedDateDDMMYYYY}`,
      `⏰ Hora: ${time}`,
      `💵 Medio de Pago: ${paymentMethod}`,
      '',
      `❌ Si necesitás cancelar, hacé clic acá: ${cancellationUrl}`,
    ].join('\n')

    return `https://wa.me/${TARGET_WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`
  }, [date, formatDDMMYYYY, formatPrice, total, service.name, client.name, time, paymentMethod, TARGET_WHATSAPP_NUMBER])

  // Pedido de turno manual, para cuando la reserva no se pudo guardar
  const requestByWhatsAppUrl = `https://wa.me/${TARGET_WHATSAPP_NUMBER}?text=${encodeURIComponent(
    [
      'Hola, quise reservar desde la página pero no se pudo guardar. ¿Me anotás este turno?',
      `👤 Cliente: ${client.name.trim()}`,
      `✂️ Servicio: ${service.name} - ${formatPrice(total)}`,
      `📅 Fecha: ${formatDDMMYYYY(date)}`,
      `⏰ Hora: ${time}`,
    ].join('\n')
  )}`

  // Intercept confirm event: save to DB first to get unique ID, then open WhatsApp
  const handleConfirm = useCallback(async (e?: React.FormEvent) => {
    if (e) e.preventDefault()
    if (!validate()) return

    const phone = client.phone
    const fullPhone = "549" + phone

    setConfirmStatus('processing')
    setSubmitError('')
    setOfferWhatsApp(false)
    try {
      // 1. Guardar primero el turno en la DB para obtener un ID único
      const bookingId = await onConfirmBooking(fullPhone, paymentMethod)

      setConfirmStatus('success')
      // Micro-interacción visual
      await new Promise((resolve) => setTimeout(resolve, 350))

      if (embeddedPayment && paymentMethod === PAYMENT_METHOD_MP) return

      const whatsappUrl = buildWhatsAppUrl(bookingId)
      // Abrir WhatsApp en nueva pestaña
      window.open(whatsappUrl, '_blank')
    } catch (error) {
      console.error('Error confirming booking:', error)
      setSubmitError(error instanceof Error ? error.message : 'No se pudo confirmar la reserva.')
      setOfferWhatsApp(error instanceof BookingNotSavedError)
      setConfirmStatus('idle')
    }
  }, [validate, client.phone, buildWhatsAppUrl, onConfirmBooking, paymentMethod, setConfirmStatus, embeddedPayment])

  // Register confirmation action for external triggers (e.g. StickyBottomBar)
  React.useEffect(() => {
    if (registerConfirmAction) {
      registerConfirmAction(handleConfirm)
    }
  }, [registerConfirmAction, handleConfirm])

  const inputBase =
    'w-full min-h-12 px-4 rounded-xl bg-zinc-950/60 border text-base text-zinc-50 placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-brand-400/40 transition-colors'

  const payOptions = [
    { id: PAYMENT_METHOD_CASH, label: 'Pago en el local', hint: 'Efectivo o transferencia al terminar', icon: Banknote, show: true },
    { id: PAYMENT_METHOD_MP, label: 'Mercado Pago', hint: 'Tarjeta, débito o dinero en cuenta', icon: CreditCard, show: MERCADOPAGO_ENABLED },
  ].filter((o) => o.show)

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Resumen de la reserva: siempre visible (arriba en celular, al costado en escritorio) */}
      <aside className="lg:col-span-5 space-y-3 lg:sticky lg:top-20 lg:self-start" aria-label="Resumen de tu turno">
        <div className="rounded-2xl bg-zinc-900/50 border border-brand-500/30 p-4 sm:p-5">
          <p className="text-sm font-semibold text-brand-300 mb-3">Tu turno</p>
          <dl className="space-y-3.5">
            <div className="flex items-start gap-3">
              <Scissors className="w-5 h-5 text-brand-400 mt-0.5 shrink-0" aria-hidden />
              <div>
                <dt className="sr-only">Servicio</dt>
                <dd className="text-base font-semibold text-zinc-50">{service.name}</dd>
                <dd className="text-sm text-zinc-300 inline-flex items-center gap-1.5"><Clock className="w-3.5 h-3.5" aria-hidden />{service.duration} minutos</dd>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Calendar className="w-5 h-5 text-brand-400 mt-0.5 shrink-0" aria-hidden />
              <div>
                <dt className="sr-only">Día y hora</dt>
                <dd className="text-base font-semibold text-zinc-50 first-letter:uppercase">{formattedDate}</dd>
                <dd className="text-sm font-semibold text-brand-300">{time} hs</dd>
              </div>
            </div>
            {tenant.address && (
              <div className="flex items-start gap-3">
                <MapPin className="w-5 h-5 text-brand-400 mt-0.5 shrink-0" aria-hidden />
                <div>
                  <dt className="sr-only">Dirección</dt>
                  <dd className="text-sm text-zinc-200">{tenant.address}</dd>
                </div>
              </div>
            )}
          </dl>
          <div className="mt-4 pt-4 border-t border-white/[0.1] flex items-end justify-between gap-3">
            <div>
              <p className="text-sm text-zinc-300">Total</p>
              <p className="text-sm text-ok">
                {paymentMethod === PAYMENT_METHOD_MP ? 'Pagás online' : 'Pagás en el local'}
              </p>
            </div>
            <p className="text-3xl font-bold tracking-tight text-zinc-50">{formatPrice(total)}</p>
          </div>
        </div>
        <p className="flex items-start gap-2 px-1 text-sm text-zinc-300">
          <Shield className="w-4 h-4 text-brand-400 mt-0.5 shrink-0" aria-hidden />
          Cancelación gratuita avisando con 2 horas de anticipación.
        </p>
      </aside>

      {/* Datos y pago */}
      <div className="lg:col-span-7">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 mb-1">
          <h3 className="text-lg font-semibold text-zinc-50 whitespace-nowrap">Tus datos</h3>
          {hasAutofilledData && (
            <span className="text-sm text-ok">Completamos tus datos de la última vez</span>
          )}
        </div>
        <p className="text-sm text-zinc-300 mb-4">Te confirmamos el turno por WhatsApp.</p>

        <div className="mb-5">
          <GoogleSignInButton variant="form" onUserAuthenticated={handleGoogleUser} />
        </div>

        <form id="booking-confirmation-form" onSubmit={handleConfirm} noValidate className="space-y-5">
          <div>
            <label htmlFor="cliente-nombre" className="block text-sm font-medium text-zinc-100 mb-1.5">
              Nombre y apellido
            </label>
            <div className="relative">
              <input
                id="cliente-nombre"
                type="text"
                autoComplete="name"
                value={client.name}
                onChange={(e) => onChangeClient('name', e.target.value)}
                placeholder="Ej. Lucas González"
                aria-invalid={!!errors.name}
                aria-describedby={errors.name ? 'err-nombre' : undefined}
                className={`${inputBase} pl-11 ${errors.name ? 'border-danger' : 'border-white/[0.14] focus:border-brand-400'}`}
              />
              <User className="w-5 h-5 text-zinc-400 absolute left-3.5 top-3.5" aria-hidden />
            </div>
            {errors.name && <p id="err-nombre" role="alert" className="text-sm text-danger mt-1.5">{errors.name}</p>}
          </div>

          <div>
            <label htmlFor="cliente-telefono" className="block text-sm font-medium text-zinc-100 mb-1.5">
              WhatsApp
            </label>
            <div className={`flex items-stretch rounded-xl bg-zinc-950/60 border overflow-hidden focus-within:ring-2 focus-within:ring-brand-400/40 transition-colors ${errors.phone ? 'border-danger' : 'border-white/[0.14] focus-within:border-brand-400'}`}>
              <span className="flex items-center px-4 bg-white/[0.05] border-r border-white/[0.14] text-zinc-200 text-base font-medium select-none shrink-0">
                +54 9
              </span>
              <input
                id="cliente-telefono"
                type="tel"
                inputMode="tel"
                autoComplete="tel-national"
                value={client.phone}
                onChange={(e) => onChangeClient('phone', e.target.value)}
                placeholder="260 465 4255"
                aria-invalid={!!errors.phone}
                aria-describedby={errors.phone ? 'err-telefono' : 'ayuda-telefono'}
                className="w-full min-h-12 px-4 bg-transparent text-base text-zinc-50 placeholder:text-zinc-500 focus:outline-none border-0"
              />
            </div>
            {errors.phone ? (
              <p id="err-telefono" role="alert" className="text-sm text-danger mt-1.5">{errors.phone}</p>
            ) : (
              <p id="ayuda-telefono" className="text-sm text-zinc-400 mt-1.5">Código de área y número, sin 0 ni 15.</p>
            )}
          </div>

          <div>
            <label htmlFor="cliente-email" className="block text-sm font-medium text-zinc-100 mb-1.5">
              Email <span className="font-normal text-zinc-400">(opcional)</span>
            </label>
            <div className="relative">
              <input
                id="cliente-email"
                type="email"
                autoComplete="email"
                value={client.email}
                onChange={(e) => onChangeClient('email', e.target.value)}
                placeholder="ejemplo@correo.com"
                className={`${inputBase} pl-11 border-white/[0.14] focus:border-brand-400`}
              />
              <Mail className="w-5 h-5 text-zinc-400 absolute left-3.5 top-3.5" aria-hidden />
            </div>
          </div>

          <div>
            <label htmlFor="cliente-notas" className="block text-sm font-medium text-zinc-100 mb-1.5">
              Algo que quieras avisarnos <span className="font-normal text-zinc-400">(opcional)</span>
            </label>
            <div className="relative">
              <textarea
                id="cliente-notas"
                rows={2}
                value={client.notes}
                onChange={(e) => onChangeClient('notes', e.target.value)}
                placeholder="Ej. Prefiero degradé bajo"
                className={`${inputBase} py-3 pl-11 border-white/[0.14] focus:border-brand-400 resize-none`}
              />
              <FileText className="w-5 h-5 text-zinc-400 absolute left-3.5 top-3.5" aria-hidden />
            </div>
          </div>

          <fieldset>
            <legend className="text-sm font-medium text-zinc-100 mb-2">¿Cómo querés pagar?</legend>
            <div role="radiogroup" className={`grid grid-cols-1 ${payOptions.length > 1 ? 'sm:grid-cols-2' : ''} gap-3`}>
              {payOptions.map((o) => {
                const active = paymentMethod === o.id
                const Icon = o.icon
                return (
                  <button
                    key={o.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => {
                      onSelectPaymentMethod(o.id)
                      setErrors((prev) => ({ ...prev, paymentMethod: undefined }))
                    }}
                    className={`flex items-center gap-3 p-3.5 min-h-16 rounded-xl border text-left transition-colors cursor-pointer ${
                      active ? 'bg-brand-600/10 border-brand-500 ring-1 ring-brand-500/60' : 'bg-white/[0.03] border-white/[0.14] hover:border-white/30'
                    }`}
                  >
                    <span className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${active ? 'bg-brand-600/20 text-brand-400' : 'bg-white/[0.05] text-zinc-300'}`}>
                      <Icon className="w-5 h-5" aria-hidden />
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className="block text-base font-semibold text-zinc-50 leading-tight">{o.label}</span>
                      <span className="block text-sm text-zinc-300 leading-snug mt-0.5">{o.hint}</span>
                    </span>
                    <span aria-hidden className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${active ? 'border-brand-400 bg-brand-600' : 'border-zinc-600'}`}>
                      {active && <span className="w-2 h-2 rounded-full bg-on-brand" />}
                    </span>
                  </button>
                )
              })}
            </div>
            {errors.paymentMethod && <p role="alert" className="text-sm text-danger mt-1.5">{errors.paymentMethod}</p>}
          </fieldset>

          {submitError && (
            <div role="alert" className="p-3.5 rounded-xl bg-danger/10 border border-danger/40 text-sm text-zinc-100">
              {submitError}
              {offerWhatsApp && (
                <a
                  href={requestByWhatsAppUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 w-full min-h-12 px-4 rounded-xl border border-white/[0.14] bg-white/[0.04] hover:bg-white/[0.07] font-semibold text-zinc-50 flex items-center justify-center gap-2 transition-colors"
                >
                  <MessageCircle className="w-5 h-5" aria-hidden />
                  Pedir el turno por WhatsApp
                </a>
              )}
            </div>
          )}

          <div className="space-y-2.5">
            <motion.button
              type="submit"
              disabled={confirmStatus === 'processing' || confirmStatus === 'success'}
              whileTap={confirmStatus === 'idle' && !reduceMotion ? { scale: 0.98 } : undefined}
              className={`w-full min-h-14 px-6 rounded-xl font-semibold text-base flex items-center justify-center gap-2.5 transition-colors cursor-pointer disabled:cursor-default ${
                confirmStatus === 'success'
                  ? 'bg-ok text-zinc-950'
                  : 'bg-brand-600 hover:bg-brand-500 text-on-brand'
              } ${confirmStatus === 'processing' ? 'opacity-80' : ''}`}
            >
              {confirmStatus === 'processing' ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" aria-hidden />
                  <span>{paymentMethod === PAYMENT_METHOD_MP ? 'Preparando tu pago…' : 'Reservando…'}</span>
                </>
              ) : confirmStatus === 'success' ? (
                <>
                  <CheckCircle2 className="w-5 h-5" aria-hidden />
                  <span>¡Reserva lista!</span>
                </>
              ) : paymentMethod === PAYMENT_METHOD_MP ? (
                <>
                  <CreditCard className="w-5 h-5" aria-hidden />
                  <span>Confirmar y pagar online</span>
                </>
              ) : (
                <>
                  <MessageCircle className="w-5 h-5" aria-hidden />
                  <span>Confirmar reserva</span>
                </>
              )}
            </motion.button>
            <p className="text-center text-sm text-zinc-300">
              {paymentMethod === PAYMENT_METHOD_MP
                ? 'Después te llevamos al pago seguro de Mercado Pago.'
                : 'Al confirmar se abre WhatsApp con el resumen de tu turno.'}
            </p>
          </div>
        </form>
      </div>
    </div>
  )
}

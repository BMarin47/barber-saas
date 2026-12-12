'use client'

import React from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import {
  CheckCircle2,
  Calendar,
  Clock,
  Scissors,
  MapPin,
  MessageCircle,
  RotateCcw,
  Share2,
  Banknote,
  CreditCard,
} from 'lucide-react'
import { TenantInfo, ServiceItem, ClientDetails } from '@/types/booking'
import { calculateTotal } from '@/lib/pricing'

interface BookingSuccessTicketProps {
  tenant: TenantInfo
  service: ServiceItem
  date: string
  time: string
  client: ClientDetails
  bookingCode?: string
  paymentMethod?: string
  paymentLink?: string | null
  onReset: () => void
  currency?: string
}

export const BookingSuccessTicket: React.FC<BookingSuccessTicketProps> = ({
  tenant,
  service,
  date,
  time,
  client,
  bookingCode = 'GB-5420',
  paymentMethod,
  paymentLink,
  onReset,
  currency = 'ARS',
}) => {
  const reduceMotion = useReducedMotion()
  const formattedDate = React.useMemo(() => {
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

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('es-AR', {
      style: 'currency',
      currency: currency === 'USD' ? 'USD' : 'ARS',
      maximumFractionDigits: 0,
    }).format(price)
  }

  // Total a abonar: valor completo del servicio, calculado con la misma regla que el servidor
  const total = calculateTotal(service.price)

  const formatDDMMYYYY = (dateStr: string): string => {
    if (!dateStr) return ''
    const parts = dateStr.split('-')
    if (parts.length === 3) {
      const [year, month, day] = parts
      return `${day.padStart(2, '0')}/${month.padStart(2, '0')}/${year}`
    }
    return dateStr
  }

  const whatsappMessage = [
    'Hola, quiero confirmar mi reserva en la barbería.',
    `👤 Cliente: ${client.name.trim()}`,
    `✂️ Servicio: ${service.name} - ${formatPrice(total)}`,
    `📅 Fecha: ${formatDDMMYYYY(date)}`,
    `⏰ Hora: ${time}`,
    ...(paymentMethod ? [`💵 Medio de Pago: ${paymentMethod}`] : []),
    ...(paymentLink ? [`💳 Link de Pago Mercado Pago: ${paymentLink}`] : []),
  ].join('\n')

  const whatsappNumber = (tenant.whatsappNumber || '5492604654255').replace(/\D/g, '')
  const whatsappUrl = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(whatsappMessage)}`

  const handleShare = () => {
    if (navigator.share) {
      navigator.share({
        title: `Mi Turno en ${tenant.name}`,
        text: `Tengo turno para ${service.name} el ${formattedDate} a las ${time} hs en ${tenant.name}!`,
      }).catch(() => {})
    }
  }

  const phoneText = client.phone ? (client.phone.startsWith('+') ? client.phone : `+54 9 ${client.phone}`) : ''

  return (
    <div className="max-w-xl mx-auto space-y-6 py-2">
      <div className="text-center space-y-2">
        <motion.div
          initial={reduceMotion ? false : { scale: 0.6, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 300, damping: 18 }}
          className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-ok/15 border border-ok/40 text-ok mb-1"
        >
          <CheckCircle2 className="w-9 h-9" aria-hidden />
        </motion.div>
        <h2 className="font-display text-3xl font-semibold text-zinc-50 text-balance">¡Listo, tu turno está reservado!</h2>
        <p className="text-base text-zinc-300">Guardá este comprobante. Si necesitás cancelar, avisanos con 2 horas de anticipación.</p>
      </div>

      <div className="relative rounded-3xl bg-zinc-900/60 border border-white/[0.12] overflow-hidden">
        <div aria-hidden className="absolute -top-16 -right-16 w-48 h-48 bg-brand-600/15 rounded-full blur-3xl pointer-events-none" />

        <div className="relative flex flex-col sm:flex-row sm:items-start justify-between gap-3 p-5 sm:p-6 border-b border-dashed border-white/20">
          <div className="min-w-0">
            <p className="text-sm text-brand-300">Comprobante de turno</p>
            <h3 className="font-display text-xl font-semibold text-zinc-50 text-balance">{tenant.name}</h3>
          </div>
          <div className="sm:text-right min-w-0">
            <p className="text-sm text-zinc-300">Código</p>
            <p className="font-mono text-sm font-bold text-brand-300 break-all">#{bookingCode}</p>
          </div>
        </div>

        <dl className="relative p-5 sm:p-6 space-y-4">
          <div className="flex items-start gap-3">
            <Scissors className="w-5 h-5 text-brand-400 mt-0.5 shrink-0" aria-hidden />
            <div>
              <dt className="text-sm text-zinc-300">Servicio</dt>
              <dd className="text-base font-semibold text-zinc-50">{service.name}</dd>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex items-start gap-3">
              <Calendar className="w-5 h-5 text-brand-400 mt-0.5 shrink-0" aria-hidden />
              <div>
                <dt className="text-sm text-zinc-300">Día</dt>
                <dd className="text-base font-semibold text-zinc-50 first-letter:uppercase">{formattedDate}</dd>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Clock className="w-5 h-5 text-brand-400 mt-0.5 shrink-0" aria-hidden />
              <div>
                <dt className="text-sm text-zinc-300">Hora</dt>
                <dd className="text-base font-semibold text-brand-300">{time} hs · {service.duration} min</dd>
              </div>
            </div>
          </div>
          <div className="pt-3 border-t border-white/[0.08]">
            <dt className="text-sm text-zinc-300">A nombre de</dt>
            <dd className="text-base font-semibold text-zinc-50">{client.name}</dd>
            {(phoneText || client.email) && (
              <dd className="text-sm text-zinc-300">{[phoneText, client.email].filter(Boolean).join(' · ')}</dd>
            )}
          </div>
          {tenant.address && (
            <div className="flex items-start gap-3">
              <MapPin className="w-5 h-5 text-brand-400 mt-0.5 shrink-0" aria-hidden />
              <div>
                <dt className="text-sm text-zinc-300">Dirección</dt>
                <dd className="text-base text-zinc-100">{tenant.address}</dd>
              </div>
            </div>
          )}
          {paymentMethod && (
            <div className="flex items-start gap-3">
              {paymentMethod === 'Mercado Pago' ? (
                <CreditCard className="w-5 h-5 text-brand-400 mt-0.5 shrink-0" aria-hidden />
              ) : (
                <Banknote className="w-5 h-5 text-brand-400 mt-0.5 shrink-0" aria-hidden />
              )}
              <div>
                <dt className="text-sm text-zinc-300">Medio de pago</dt>
                <dd className="text-base text-zinc-100">{paymentMethod}</dd>
              </div>
            </div>
          )}
        </dl>

        <div className="relative p-5 sm:p-6 border-t border-dashed border-white/20 bg-white/[0.03]">
          <div className="flex items-end justify-between gap-3 mb-4">
            <p className="text-sm text-zinc-300">Total a abonar</p>
            <p className="text-3xl font-bold tracking-tight text-brand-300">{formatPrice(total)}</p>
          </div>
          <div className="flex flex-col sm:flex-row gap-2.5">
            {paymentLink && (
              <a
                href={paymentLink}
                target="_blank"
                rel="noreferrer"
                className="flex-1 inline-flex items-center justify-center gap-2 min-h-12 px-4 rounded-xl bg-brand-600 hover:bg-brand-500 text-on-brand text-base font-semibold transition-colors"
              >
                <CreditCard className="w-5 h-5" aria-hidden />
                Pagar online
              </a>
            )}
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noreferrer"
              className="flex-1 inline-flex items-center justify-center gap-2 min-h-12 px-4 rounded-xl bg-ok hover:brightness-110 text-zinc-950 text-base font-semibold transition"
            >
              <MessageCircle className="w-5 h-5" aria-hidden />
              Enviar por WhatsApp
            </a>
            <button
              type="button"
              onClick={handleShare}
              aria-label="Compartir comprobante"
              className="inline-flex items-center justify-center gap-2 min-h-12 min-w-12 px-4 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-100 border border-white/[0.12] transition-colors cursor-pointer"
            >
              <Share2 className="w-5 h-5" aria-hidden />
              <span className="sm:hidden">Compartir</span>
            </button>
          </div>
        </div>
      </div>

      <div className="text-center">
        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center gap-2 min-h-12 px-5 rounded-xl bg-transparent border border-white/[0.14] hover:border-brand-400 text-zinc-100 text-base font-medium transition-colors cursor-pointer"
        >
          <RotateCcw className="w-4 h-4 text-brand-400" aria-hidden />
          Reservar otro turno
        </button>
      </div>
    </div>
  )
}

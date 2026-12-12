'use client'

import React, { useEffect, useState } from 'react'
import { initMercadoPago, Payment } from '@mercadopago/sdk-react'
import { Loader2, Shield } from 'lucide-react'

interface PaymentBrickPanelProps {
  bookingId: string
  amount: number
  publicKey: string
  preferenceId?: string | null
  payerEmail?: string
  onPaid: () => void
  /** Pago pendiente de acreditación (in_process / pending). */
  onPending: () => void
}

/** Payment Brick embebido de Mercado Pago (tarjetas y dinero en cuenta). */
export const PaymentBrickPanel: React.FC<PaymentBrickPanelProps> = ({
  bookingId,
  amount,
  publicKey,
  preferenceId,
  payerEmail,
  onPaid,
  onPending,
}) => {
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    initMercadoPago(publicKey, { locale: 'es-AR' })
  }, [publicKey])

  return (
    <div className="rounded-3xl bg-zinc-900/50 border border-white/[0.12] p-5 sm:p-6 space-y-4">
      <div>
        <h2 className="font-display text-2xl font-semibold text-zinc-50">Pagá tu turno online</h2>
        <p className="text-base text-zinc-300 mt-1">
          Tu horario ya está reservado. Completá el pago para terminar.
        </p>
      </div>

      {!ready && (
        <div className="flex items-center gap-2 text-base text-zinc-300">
          <Loader2 className="w-4 h-4 animate-spin" aria-hidden /> Cargando medios de pago…
        </div>
      )}

      <div className="rounded-2xl bg-white p-2">
        <Payment
          initialization={{
            amount,
            ...(preferenceId ? { preferenceId } : {}),
            ...(payerEmail ? { payer: { email: payerEmail } } : {}),
          }}
          customization={{
            paymentMethods: {
              creditCard: 'all',
              debitCard: 'all',
              ...(preferenceId ? { mercadoPago: 'all' as const } : {}),
            },
          }}
          onReady={() => setReady(true)}
          onError={(err) => {
            console.error('Payment Brick error:', err)
            setError('No se pudo cargar el formulario de pago. Intentá nuevamente.')
          }}
          onSubmit={async ({ formData }) => {
            setError('')
            try {
              const res = await fetch('/api/payments/process', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ bookingId, formData }),
              })
              const data = await res.json().catch(() => ({}))
              if (!res.ok || !data.success) {
                throw new Error(data.error || 'No se pudo procesar el pago')
              }
              if (data.status === 'approved') {
                onPaid()
              } else if (data.status === 'in_process' || data.status === 'pending') {
                onPending()
              } else {
                const msg = 'El pago fue rechazado. Probá con otro medio de pago.'
                setError(msg)
                throw new Error(msg)
              }
            } catch (e) {
              setError(e instanceof Error ? e.message : 'Error al procesar el pago')
              throw e
            }
          }}
        />
      </div>

      {error && (
        <div role="alert" className="p-3.5 rounded-xl bg-danger/10 border border-danger/40 text-sm text-zinc-100">
          {error}
        </div>
      )}

      <div className="flex items-center gap-2 text-sm text-zinc-300">
        <Shield className="w-4 h-4 text-brand-400 shrink-0" aria-hidden />
        <span>Pago seguro procesado por Mercado Pago.</span>
      </div>
    </div>
  )
}

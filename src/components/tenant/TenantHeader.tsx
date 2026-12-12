'use client'

import React from 'react'
import { Scissors, MapPin, Star, Clock, MessageCircle, Phone } from 'lucide-react'
import { GoogleSignInButton } from '@/components/auth/GoogleSignInButton'
import { SmartImage } from '@/components/ui/SmartImage'
import type { TenantInfo } from '@/types/booking'

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('')
}

function whatsappHref(tenant: TenantInfo): string | null {
  const n = (tenant.whatsappNumber || '').replace(/\D/g, '')
  return n ? `https://wa.me/${n}` : null
}

/** Barra superior simple: marca + acceso con Google. */
export const TenantTopBar: React.FC<{ tenant: TenantInfo }> = () => (
  <nav className="sticky top-0 z-50 border-b border-white/[0.08] bg-zinc-950/80 backdrop-blur-xl">
    <div className="max-w-4xl mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-3">
      <div className="flex items-center gap-2.5 min-w-0">
        <span className="w-8 h-8 rounded-lg bg-brand-600 text-on-brand flex items-center justify-center shrink-0">
          <Scissors className="w-4 h-4" aria-hidden />
        </span>
        <span className="text-sm font-semibold text-zinc-100 truncate">Reservá tu turno</span>
      </div>
      <GoogleSignInButton variant="navbar" />
    </div>
  </nav>
)

/** Portada del negocio: foto, nombre, dirección y contacto. Compacta para que el primer servicio quede a la vista. */
export const TenantHero: React.FC<{ tenant: TenantInfo }> = ({ tenant }) => {
  const wa = whatsappHref(tenant)
  const place = [tenant.address, tenant.city].filter(Boolean).join(', ')
  const hasRating = typeof tenant.rating === 'number' && tenant.rating > 0

  return (
    <header className="w-full max-w-4xl mx-auto px-3 sm:px-6 pt-3 sm:pt-5">
      <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-zinc-900 min-h-[168px] sm:min-h-[240px] flex">
        <div className="absolute inset-0">
          <SmartImage
            src={tenant.coverUrl}
            alt=""
            priority
            sizes="(max-width: 896px) 100vw, 896px"
            fallback={<div className="absolute inset-0 bg-gradient-to-br from-brand-700/40 via-zinc-900 to-zinc-950" />}
          />
        </div>
        <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/70 to-zinc-950/10" />

        <div className="relative w-full self-end p-4 sm:p-6 flex items-end justify-between gap-3">
          <div className="flex items-end gap-3 sm:gap-4 min-w-0">
            <div className="relative w-14 h-14 sm:w-20 sm:h-20 rounded-2xl overflow-hidden border border-white/20 bg-zinc-900 shrink-0">
              <SmartImage
                src={tenant.logoUrl}
                alt={`Logo de ${tenant.name}`}
                sizes="80px"
                fallback={
                  <span className="font-display text-xl sm:text-2xl font-semibold text-brand-400">
                    {initials(tenant.name)}
                  </span>
                }
              />
            </div>
            <div className="min-w-0">
              <h1 className="font-display text-2xl sm:text-4xl font-semibold leading-tight text-zinc-50 text-balance">
                {tenant.name}
              </h1>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-sm text-zinc-300">
                {place && (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="w-4 h-4 text-brand-400 shrink-0" aria-hidden />
                    {place}
                  </span>
                )}
                {hasRating && (
                  <span className="inline-flex items-center gap-1">
                    <Star className="w-4 h-4 fill-brand-400 text-brand-400" aria-hidden />
                    <strong className="font-semibold text-zinc-50">{new Intl.NumberFormat('es-AR', { maximumFractionDigits: 2 }).format(tenant.rating!)}</strong>
                    {tenant.reviewCount ? <span className="text-zinc-400">({tenant.reviewCount})</span> : null}
                  </span>
                )}
                {tenant.openingHours && (
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-brand-400 shrink-0" aria-hidden />
                    {tenant.openingHours}
                  </span>
                )}
              </div>
            </div>
          </div>

          {wa && (
            <a
              href={wa}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Escribirnos por WhatsApp"
              className="shrink-0 inline-flex items-center justify-center gap-2 h-11 min-w-11 px-3 sm:px-4 rounded-xl bg-zinc-950/70 border border-white/20 text-zinc-50 text-sm font-medium backdrop-blur hover:bg-zinc-900 transition-colors"
            >
              <MessageCircle className="w-5 h-5 text-ok" aria-hidden />
              <span className="hidden sm:inline">WhatsApp</span>
            </a>
          )}
        </div>
      </div>
    </header>
  )
}

/** Pie con datos útiles para el cliente. */
export const TenantFooter: React.FC<{ tenant: TenantInfo }> = ({ tenant }) => {
  const wa = whatsappHref(tenant)
  const place = [tenant.address, tenant.city].filter(Boolean).join(', ')
  return (
    <footer className="mt-8 border-t border-white/[0.08] bg-zinc-950/85 py-6 pb-10 text-sm text-zinc-400">
      <div className="max-w-4xl mx-auto px-3 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="font-display text-base text-zinc-200">{tenant.name}</p>
          {place && <p>{place}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          {tenant.phone && (
            <a href={`tel:${tenant.phone.replace(/[^\d+]/g, '')}`} className="inline-flex items-center gap-1.5 min-h-11 hover:text-zinc-100">
              <Phone className="w-4 h-4" aria-hidden /> {tenant.phone}
            </a>
          )}
          {wa && (
            <a href={wa} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 min-h-11 hover:text-zinc-100">
              <MessageCircle className="w-4 h-4" aria-hidden /> WhatsApp
            </a>
          )}
        </div>
      </div>
    </footer>
  )
}

'use client'

import React from 'react'
import Link from 'next/link'
import { Scissors, Star, ArrowRight, MapPin } from 'lucide-react'
import { GoogleSignInButton } from '@/components/auth/GoogleSignInButton'
import { mockTenant } from '@/data/mock-tenant'
import { brandStyle } from '@/theme/brand'

export default function LoginPage() {
  const hasRating = typeof mockTenant.rating === 'number' && mockTenant.rating > 0
  return (
    <main
      style={brandStyle(mockTenant.primaryColor)}
      className="min-h-screen bg-zinc-950 text-zinc-100 relative overflow-hidden flex flex-col items-center justify-center px-4 py-10"
    >
      <div aria-hidden className="absolute top-1/3 left-1/2 -translate-x-1/2 w-[700px] h-[380px] opacity-[0.1] blur-[120px] bg-brand-600 rounded-full pointer-events-none" />

      <div className="w-full max-w-md relative z-10">
        <div className="rounded-3xl bg-zinc-900/60 border border-white/[0.12] p-7 sm:p-9 space-y-6 text-center">
          <div className="flex flex-col items-center space-y-3">
            <div className="w-16 h-16 rounded-2xl bg-brand-600 text-on-brand flex items-center justify-center">
              <Scissors className="w-8 h-8" aria-hidden />
            </div>
            <div>
              <h1 className="font-display text-3xl font-semibold text-zinc-50 text-balance">{mockTenant.name}</h1>
              <p className="text-base text-zinc-300 mt-2 max-w-xs mx-auto">
                Entrá con tu cuenta de Google y reservá tu turno en segundos.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-sm text-zinc-300">
              {hasRating && (
                <span className="inline-flex items-center gap-1">
                  <Star className="w-4 h-4 fill-brand-400 text-brand-400" aria-hidden />
                  <strong className="text-zinc-50">{new Intl.NumberFormat('es-AR', { maximumFractionDigits: 2 }).format(mockTenant.rating!)}</strong>
                </span>
              )}
              {mockTenant.address && (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-brand-400" aria-hidden />
                  {mockTenant.address}
                </span>
              )}
            </div>
          </div>

          <div className="border-t border-white/[0.1]" />

          <div className="space-y-3">
            <GoogleSignInButton variant="login" />
            <p className="text-sm text-zinc-300">Con tu cuenta completamos tu nombre y email para que reserves más rápido.</p>
            <Link
              href="/"
              className="inline-flex items-center justify-center gap-1.5 min-h-11 text-base font-medium text-brand-300 hover:text-zinc-50 transition-colors px-3 rounded-xl"
            >
              <span>Reservar sin iniciar sesión</span>
              <ArrowRight className="w-4 h-4" aria-hidden />
            </Link>
          </div>
        </div>
      </div>
    </main>
  )
}

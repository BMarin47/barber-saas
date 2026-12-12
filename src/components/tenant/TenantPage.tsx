import React from 'react'
import { BookingWizard } from '@/components/booking/BookingWizard'
import { TenantTopBar, TenantHero, TenantFooter } from './TenantHeader'
import { brandStyle } from '@/theme/brand'
import type { TenantInfo, ServiceItem } from '@/types/booking'

interface TenantPageProps {
  tenant: TenantInfo
  services: ServiceItem[]
}

/** Página pública de reservas de un negocio. El color de marca se aplica acá, a todo lo de adentro. */
export function TenantPage({ tenant, services }: TenantPageProps) {
  return (
    <main
      style={brandStyle(tenant.primaryColor)}
      className="min-h-screen bg-zinc-950 text-zinc-100 relative overflow-x-hidden flex flex-col"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-[900px] h-[380px] opacity-[0.12] blur-[120px] bg-brand-600 rounded-full"
      />
      <TenantTopBar tenant={tenant} />
      <TenantHero tenant={tenant} />
      <section className="flex-1 w-full">
        <BookingWizard tenant={tenant} services={services} />
      </section>
      <TenantFooter tenant={tenant} />
    </main>
  )
}

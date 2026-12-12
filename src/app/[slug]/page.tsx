import React from 'react'
import { notFound } from 'next/navigation'
import { TenantPage } from '@/components/tenant/TenantPage'
import { mockTenant, mockServices } from '@/data/mock-tenant'

interface TenantPageProps {
  params: Promise<{ slug: string }>
}

export default async function TenantBookingPage({ params }: TenantPageProps) {
  const { slug } = await params

  const tenant = slug === mockTenant.slug ? mockTenant : { ...mockTenant, slug, name: slug.replace(/-/g, ' ').toUpperCase() }

  if (!tenant) {
    notFound()
  }

  return <TenantPage tenant={tenant} services={mockServices} />
}

import { TenantPage } from '@/components/tenant/TenantPage'
import { mockTenant, mockServices } from '@/data/mock-tenant'

export default function HomePage() {
  return <TenantPage tenant={mockTenant} services={mockServices} />
}

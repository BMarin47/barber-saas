export interface TenantInfo {
  id: string
  slug: string
  name: string
  description?: string | null
  phone?: string | null
  whatsappNumber?: string | null
  address?: string | null
  city?: string | null
  logoUrl?: string | null
  coverUrl?: string | null
  primaryColor: string
  currency: string
  /** Calificación y reseñas: sólo se muestran si el negocio las tiene cargadas. */
  rating?: number
  reviewCount?: number
  /** Horario de atención en texto libre, ej. "Lun a Sáb: 09:00 - 21:00 hs". Opcional. */
  openingHours?: string | null
}

export interface ServiceItem {
  id: string
  tenantId: string
  name: string
  description: string
  price: number
  duration: number // en minutos
  category: string
  imageUrl?: string
  popular?: boolean
}

export interface ClientDetails {
  name: string
  phone: string
  email: string
  notes: string
}

export interface TimeSlot {
  time: string // "09:00", "09:45"
  available: boolean
  period: 'morning' | 'afternoon'
}

export interface BookingState {
  service: ServiceItem | null
  date: string // YYYY-MM-DD
  time: string // HH:MM
  client: ClientDetails
  paymentMethod?: string
}

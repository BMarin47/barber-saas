'use client'

import React, { useState, useEffect, useMemo, useCallback } from 'react'
import Link from 'next/link'
import {
  Scissors,
  Calendar,
  Search,
  Lock,
  LogOut,
  RefreshCw,
  CheckCircle2,
  XCircle,
  QrCode,
  DollarSign,
  CalendarDays,
  CalendarClock,
  ExternalLink,
  Copy,
  Check,
  ShieldAlert,
  CreditCard,
  Banknote,
  Phone,
  MessageCircle,
  AlertCircle,
} from 'lucide-react'
import { getArgentinaNow } from '@/utils/generateTimeSlots'
import { mockTenant } from '@/data/mock-tenant'
import { brandStyle } from '@/theme/brand'

/** "2026-12-11" → "vie 11 dic" */
function shortDate(dateStr: string): string {
  const p = dateStr.split('-').map(Number)
  if (p.length !== 3 || p.some(Number.isNaN)) return dateStr
  return new Intl.DateTimeFormat('es-AR', { weekday: 'short', day: 'numeric', month: 'short' })
    .format(new Date(p[0], p[1] - 1, p[2]))
    .replace(/\./g, '')
}

const money = (n: number) => `$${n.toLocaleString('es-AR')}`

interface Booking {
  id: string
  tenantId?: string
  clientName: string
  clientPhone: string
  serviceName: string
  professionalName?: string
  date: string
  time: string
  status: string
  totalPrice?: number
  paymentMethod?: string
  paymentStatus?: string
  paymentId?: string
  preferenceId?: string
  clientNotes?: string
  createdAt?: string
}

export default function AdminDashboardPage() {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false)
  const [passwordInput, setPasswordInput] = useState<string>('')
  const [authError, setAuthError] = useState<string>('')
  const [authLoading, setAuthLoading] = useState<boolean>(false)
  const [verifyingSession, setVerifyingSession] = useState<boolean>(true)

  const [bookings, setBookings] = useState<Booking[]>([])
  const [loading, setLoading] = useState<boolean>(false)
  const [searchQuery, setSearchQuery] = useState<string>('')
  const [activeTab, setActiveTab] = useState<'today' | 'upcoming' | 'all' | 'cancelled'>('today')
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [confirmingId, setConfirmingId] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string>('')
  const [loadError, setLoadError] = useState<boolean>(false)

  const todayStr = useMemo(() => getArgentinaNow().dateStr, [])

  const fetchBookings = useCallback(async () => {
    try {
      setLoading(true)
      setLoadError(false)
      const res = await fetch('/api/bookings')
      if (res.status === 401) {
        setIsAuthenticated(false)
        setAuthError('Tu sesión venció. Ingresá de nuevo.')
        return
      }
      const data = await res.json()
      if (data.success && Array.isArray(data.bookings)) {
        setBookings(data.bookings)
      } else {
        setLoadError(true)
      }
    } catch (err) {
      console.error('Error fetching bookings:', err)
      setLoadError(true)
    } finally {
      setLoading(false)
    }
  }, [])

  // Verificar sesión activa segura en el servidor
  useEffect(() => {
    async function checkSession() {
      try {
        setVerifyingSession(true)
        const res = await fetch('/api/admin/me')
        const data = await res.json()
        if (data.authenticated) {
          setIsAuthenticated(true)
          await fetchBookings()
        } else {
          setIsAuthenticated(false)
        }
      } catch {
        setIsAuthenticated(false)
      } finally {
        setVerifyingSession(false)
      }
    }
    checkSession()
  }, [fetchBookings])

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setAuthLoading(true)
    setAuthError('')

    try {
      const res = await fetch('/api/admin/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: passwordInput }),
      })
      const data = await res.json()

      if (data.success) {
        setIsAuthenticated(true)
        setPasswordInput('')
        await fetchBookings()
      } else {
        setAuthError(data.error || 'La contraseña no es correcta.')
      }
    } catch (err) {
      console.error(err)
      setAuthError('No pudimos conectarnos. Revisá tu conexión e intentá de nuevo.')
    } finally {
      setAuthLoading(false)
    }
  }

  const handleLogout = async () => {
    try {
      await fetch('/api/admin/logout', { method: 'POST' })
    } catch {
      // Ignorar
    } finally {
      setIsAuthenticated(false)
      setPasswordInput('')
      setBookings([])
    }
  }

  const handleCancelBooking = async (id: string) => {
    try {
      setActionLoadingId(id)
      setActionError('')
      const res = await fetch(`/api/bookings/${id}`, { method: 'POST' })
      const data = await res.json()
      if (data.success) {
        setBookings((prev) =>
          prev.map((b) => (b.id === id ? { ...b, status: 'CANCELLED' } : b))
        )
        setConfirmingId(null)
      } else {
        setActionError(data.error || 'No pudimos cancelar el turno. Probá de nuevo.')
      }
    } catch (err) {
      console.error(err)
      setActionError('No pudimos cancelar el turno. Revisá tu conexión e intentá de nuevo.')
    } finally {
      setActionLoadingId(null)
    }
  }

  const handleCopyCancelLink = (id: string) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://barber-saas-nu.vercel.app'
    const url = `${origin}/cancelar/${id}`
    navigator.clipboard.writeText(url)
    setCopiedId(id)
    setTimeout(() => setCopiedId(null), 2000)
  }

  // Filter Bookings
  const filteredBookings = useMemo(() => {
    return bookings.filter((b) => {
      // Tab filter
      if (activeTab === 'today') {
        if (b.date !== todayStr) return false
      } else if (activeTab === 'upcoming') {
        if (b.date <= todayStr || b.status === 'CANCELLED') return false
      } else if (activeTab === 'cancelled') {
        if (b.status !== 'CANCELLED' && b.status !== 'Cancelado') return false
      }

      // Search query filter
      if (!searchQuery.trim()) return true
      const q = searchQuery.toLowerCase()
      return (
        b.clientName.toLowerCase().includes(q) ||
        b.clientPhone.toLowerCase().includes(q) ||
        b.serviceName.toLowerCase().includes(q)
      )
    })
  }, [bookings, activeTab, todayStr, searchQuery])

  // KPIs
  const stats = useMemo(() => {
    const todayBookings = bookings.filter((b) => b.date === todayStr)
    const todayConfirmed = todayBookings.filter((b) => b.status !== 'CANCELLED' && b.status !== 'Cancelado')
    const todayRevenue = todayConfirmed.reduce((sum, b) => sum + (b.totalPrice || 0), 0)
    const upcomingCount = bookings.filter((b) => b.date > todayStr && b.status !== 'CANCELLED' && b.status !== 'Cancelado').length
    const totalCancelled = bookings.filter((b) => b.status === 'CANCELLED' || b.status === 'Cancelado').length
    const paidOnlineCount = bookings.filter((b) => b.paymentStatus === 'PAID').length

    return {
      todayCount: todayConfirmed.length,
      todayRevenue,
      upcomingCount,
      totalCount: bookings.length,
      cancelledCount: totalCancelled,
      paidOnlineCount,
    }
  }, [bookings, todayStr])

  const shell = 'min-h-screen bg-zinc-950 text-zinc-100'
  const field =
    'w-full min-h-12 px-4 rounded-xl bg-zinc-950/70 border border-white/[0.14] focus:border-brand-400 text-base text-zinc-50 placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-brand-400/40 transition-colors'
  const iconBtn =
    'min-h-11 min-w-11 px-3 rounded-xl inline-flex items-center justify-center gap-2 text-sm font-medium transition-colors cursor-pointer'

  if (verifyingSession) {
    return (
      <main style={brandStyle(mockTenant.primaryColor)} className={`${shell} flex items-center justify-center`}>
        <div className="flex flex-col items-center gap-3" role="status" aria-live="polite">
          <RefreshCw className="w-7 h-7 text-brand-400 animate-spin" aria-hidden />
          <p className="text-base text-zinc-300">Verificando tu sesión…</p>
        </div>
      </main>
    )
  }

  // ---------- Ingreso ----------
  if (!isAuthenticated) {
    return (
      <main style={brandStyle(mockTenant.primaryColor)} className={`${shell} flex flex-col items-center justify-center px-4 py-10`}>
        <div className="w-full max-w-sm">
          <div className="rounded-3xl bg-zinc-900/60 border border-white/[0.12] p-7 sm:p-8 space-y-6">
            <div className="text-center space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-brand-600/15 border border-brand-500/30 text-brand-400 flex items-center justify-center mx-auto">
                <Lock className="w-6 h-6" aria-hidden />
              </div>
              <h1 className="font-display text-2xl font-semibold text-zinc-50">Panel del negocio</h1>
              <p className="text-base text-zinc-300">Ingresá tu contraseña para ver y manejar los turnos.</p>
            </div>

            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label htmlFor="admin-pass" className="block text-sm font-medium text-zinc-100 mb-1.5">
                  Contraseña
                </label>
                <input
                  id="admin-pass"
                  type="password"
                  required
                  autoComplete="current-password"
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  aria-invalid={!!authError}
                  aria-describedby={authError ? 'admin-pass-error' : undefined}
                  className={field}
                />
                {authError && (
                  <p id="admin-pass-error" role="alert" className="text-sm text-danger mt-1.5 flex items-center gap-1.5">
                    <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden />
                    <span>{authError}</span>
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={authLoading}
                className="w-full min-h-12 px-4 rounded-xl bg-brand-600 hover:bg-brand-500 text-on-brand font-semibold text-base flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-wait"
              >
                {authLoading ? (
                  <span>Verificando…</span>
                ) : (
                  <>
                    <Lock className="w-4 h-4" aria-hidden />
                    <span>Ingresar</span>
                  </>
                )}
              </button>

              <div className="text-center">
                <Link href="/" className="inline-flex items-center min-h-11 text-sm text-zinc-300 hover:text-zinc-50 transition-colors">
                  ← Volver a la página de reservas
                </Link>
              </div>
            </form>
          </div>
        </div>
      </main>
    )
  }

  // ---------- Panel ----------
  const tabs: { id: typeof activeTab; label: string; count?: number }[] = [
    { id: 'today', label: 'Hoy', count: bookings.filter((b) => b.date === todayStr && b.status !== 'CANCELLED').length },
    { id: 'upcoming', label: 'Próximos' },
    { id: 'all', label: 'Todos', count: bookings.length },
    { id: 'cancelled', label: 'Cancelados', count: stats.cancelledCount },
  ]

  const kpis = [
    { label: 'Turnos de hoy', value: String(stats.todayCount), hint: 'confirmados', icon: CalendarDays, tone: 'text-brand-400' },
    { label: 'Ingresos de hoy', value: money(stats.todayRevenue), hint: 'según los turnos confirmados', icon: DollarSign, tone: 'text-ok' },
    { label: 'Próximos turnos', value: String(stats.upcomingCount), hint: 'de mañana en adelante', icon: CalendarClock, tone: 'text-brand-400' },
    { label: 'Cancelados', value: String(stats.cancelledCount), hint: 'horarios liberados', icon: XCircle, tone: 'text-danger' },
  ]

  return (
    <main style={brandStyle(mockTenant.primaryColor)} className={`${shell} flex flex-col`}>
      <nav className="border-b border-white/[0.08] bg-zinc-950/80 backdrop-blur-xl sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-3 sm:px-6 min-h-16 py-2 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-9 h-9 rounded-lg bg-brand-600 text-on-brand flex items-center justify-center shrink-0">
              <Scissors className="w-4 h-4" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="font-display text-base font-semibold leading-tight text-zinc-50 truncate">{mockTenant.name}</p>
              <p className="text-sm text-zinc-300 leading-tight">Panel del negocio</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link href="/qr" aria-label="Código QR" className={`${iconBtn} bg-zinc-900/70 border border-white/[0.12] text-zinc-100 hover:border-white/30`}>
              <QrCode className="w-4 h-4 text-brand-400" aria-hidden />
              <span className="hidden sm:inline">QR</span>
            </Link>
            <Link href="/" aria-label="Ver la página de reservas" className={`${iconBtn} bg-zinc-900/70 border border-white/[0.12] text-zinc-100 hover:border-white/30`}>
              <ExternalLink className="w-4 h-4" aria-hidden />
              <span className="hidden sm:inline">Ver página</span>
            </Link>
            <button type="button" onClick={handleLogout} aria-label="Cerrar sesión" className={`${iconBtn} bg-danger/10 border border-danger/30 text-danger hover:bg-danger/20`}>
              <LogOut className="w-4 h-4" aria-hidden />
              <span className="hidden sm:inline">Salir</span>
            </button>
          </div>
        </div>
      </nav>

      <div className="max-w-6xl mx-auto px-3 sm:px-6 py-6 w-full space-y-6 flex-1">
        <div className="flex items-center justify-between gap-3">
          <h1 className="font-display text-3xl font-semibold text-zinc-50">Agenda</h1>
          <button
            type="button"
            onClick={fetchBookings}
            disabled={loading}
            className={`${iconBtn} bg-zinc-900/70 border border-white/[0.12] text-zinc-100 hover:border-white/30`}
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-brand-400' : ''}`} aria-hidden />
            <span>Actualizar</span>
          </button>
        </div>

        {/* Resumen del día */}
        <section aria-label="Resumen" className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {kpis.map((k) => {
            const Icon = k.icon
            return (
              <div key={k.label} className="rounded-2xl bg-zinc-900/50 border border-white/[0.1] p-4">
                <div className="flex items-center justify-between gap-2 text-zinc-300">
                  <span className="text-sm">{k.label}</span>
                  <Icon className={`w-5 h-5 ${k.tone}`} aria-hidden />
                </div>
                <p className="mt-1 text-3xl font-bold tracking-tight text-zinc-50">{loading && !bookings.length ? '–' : k.value}</p>
                <p className="text-sm text-zinc-400">{k.hint}</p>
              </div>
            )
          })}
        </section>

        {/* Pestañas y búsqueda */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div role="tablist" aria-label="Filtrar turnos" className="flex items-center gap-1 p-1 rounded-2xl bg-zinc-900/70 border border-white/[0.1] overflow-x-auto">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={activeTab === t.id}
                onClick={() => setActiveTab(t.id)}
                className={`min-h-11 px-4 rounded-xl text-base font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  activeTab === t.id ? 'bg-brand-600 text-on-brand' : 'text-zinc-300 hover:text-zinc-50'
                }`}
              >
                {t.label}
                {t.count !== undefined && <span className={`ml-1.5 text-sm ${activeTab === t.id ? 'opacity-90' : 'text-zinc-400'}`}>({t.count})</span>}
              </button>
            ))}
          </div>

          <div className="relative md:w-72">
            <label htmlFor="admin-buscar" className="sr-only">Buscar turno</label>
            <input
              id="admin-buscar"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar por nombre, teléfono o servicio"
              className={`${field} pl-11`}
            />
            <Search className="w-5 h-5 text-zinc-400 absolute left-3.5 top-3.5" aria-hidden />
          </div>
        </div>

        {actionError && (
          <div role="alert" className="p-3.5 rounded-xl bg-danger/10 border border-danger/40 text-sm text-zinc-100 flex items-start gap-2.5">
            <AlertCircle className="w-5 h-5 text-danger shrink-0" aria-hidden />
            <span>{actionError}</span>
          </div>
        )}

        {/* Lista de turnos */}
        <section aria-label="Turnos" className="rounded-3xl bg-zinc-900/40 border border-white/[0.1] overflow-hidden">
          {loading ? (
            <div className="divide-y divide-white/[0.06]" aria-busy="true" aria-label="Cargando turnos">
              {[0, 1, 2].map((i) => (
                <div key={i} className="p-4 sm:p-5 flex items-center gap-4">
                  <div className="w-16 h-16 rounded-2xl bg-white/[0.06] animate-pulse" />
                  <div className="flex-1 space-y-2">
                    <div className="h-5 w-1/3 rounded bg-white/[0.06] animate-pulse" />
                    <div className="h-4 w-1/2 rounded bg-white/[0.05] animate-pulse" />
                  </div>
                </div>
              ))}
            </div>
          ) : loadError ? (
            <div className="py-14 text-center space-y-3 px-4">
              <div className="w-12 h-12 rounded-2xl bg-danger/10 text-danger flex items-center justify-center mx-auto">
                <AlertCircle className="w-6 h-6" aria-hidden />
              </div>
              <h2 className="text-lg font-semibold text-zinc-50">No pudimos cargar los turnos</h2>
              <p className="text-base text-zinc-300">Revisá tu conexión e intentá de nuevo.</p>
              <button type="button" onClick={fetchBookings} className={`${iconBtn} bg-brand-600 hover:bg-brand-500 text-on-brand`}>
                <RefreshCw className="w-4 h-4" aria-hidden /> Reintentar
              </button>
            </div>
          ) : filteredBookings.length === 0 ? (
            <div className="py-14 text-center space-y-3 px-4">
              <div className="w-12 h-12 rounded-2xl bg-zinc-800 text-zinc-300 flex items-center justify-center mx-auto">
                <Calendar className="w-6 h-6" aria-hidden />
              </div>
              <h2 className="text-lg font-semibold text-zinc-50">No hay turnos para mostrar</h2>
              <p className="text-base text-zinc-300 max-w-sm mx-auto">
                {searchQuery
                  ? 'Ningún turno coincide con lo que buscaste.'
                  : activeTab === 'today'
                  ? 'Todavía no hay turnos para hoy.'
                  : 'No hay turnos en esta categoría.'}
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-white/[0.08]">
              {filteredBookings.map((b) => {
                const isCancelled = b.status === 'CANCELLED' || b.status === 'Cancelado'
                const isPaid = b.paymentStatus === 'PAID'
                const cleanPhone = b.clientPhone.replace(/\D/g, '')
                const asking = confirmingId === b.id

                return (
                  <li key={b.id} className={`p-4 sm:p-5 ${isCancelled ? 'opacity-70' : ''}`}>
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div className="flex items-start gap-3.5 min-w-0">
                        <div
                          className={`w-16 h-16 rounded-2xl flex flex-col items-center justify-center shrink-0 border ${
                            isCancelled ? 'bg-danger/10 border-danger/30 text-danger' : 'bg-brand-600/15 border-brand-500/30 text-brand-300'
                          }`}
                        >
                          <span className="text-lg font-bold leading-none">{b.time}</span>
                          <span className="text-sm text-zinc-300">hs</span>
                        </div>

                        <div className="min-w-0 space-y-1.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="text-lg font-semibold text-zinc-50">{b.clientName}</h3>
                            {isCancelled ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-sm font-medium bg-danger/10 text-danger border border-danger/30">
                                <XCircle className="w-3.5 h-3.5" aria-hidden /> Cancelado
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-sm font-medium bg-ok/10 text-ok border border-ok/30">
                                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden /> Confirmado
                              </span>
                            )}
                            {isPaid ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-sm font-medium bg-ok/10 text-ok border border-ok/30">
                                <Check className="w-3.5 h-3.5" aria-hidden /> Pagó online
                              </span>
                            ) : b.paymentMethod === 'Mercado Pago' ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-sm font-medium bg-brand-600/10 text-brand-300 border border-brand-500/30">
                                <CreditCard className="w-3.5 h-3.5" aria-hidden /> Pago online pendiente
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-sm font-medium bg-zinc-800 text-zinc-200 border border-white/[0.1]">
                                <Banknote className="w-3.5 h-3.5" aria-hidden /> Paga en el local
                              </span>
                            )}
                          </div>

                          <p className="text-base text-zinc-200">
                            <span className="font-medium">{b.serviceName}</span>
                            {b.totalPrice ? <span className="text-zinc-300"> · {money(b.totalPrice)}</span> : null}
                            {b.date !== todayStr && <span className="text-zinc-300 capitalize"> · {shortDate(b.date)}</span>}
                          </p>
                          <p className="text-sm text-zinc-300">{cleanPhone ? `+${cleanPhone}` : b.clientPhone}</p>
                          {b.clientNotes && <p className="text-sm text-zinc-300 italic">“{b.clientNotes}”</p>}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 md:justify-end shrink-0">
                        <a href={`tel:+${cleanPhone}`} aria-label={`Llamar a ${b.clientName}`} className={`${iconBtn} bg-zinc-800 hover:bg-zinc-700 text-zinc-50 border border-white/[0.1]`}>
                          <Phone className="w-4 h-4" aria-hidden />
                          <span>Llamar</span>
                        </a>
                        <a
                          href={`https://wa.me/${cleanPhone}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Escribir a ${b.clientName} por WhatsApp`}
                          className={`${iconBtn} bg-ok/10 hover:bg-ok/20 text-ok border border-ok/30`}
                        >
                          <MessageCircle className="w-4 h-4" aria-hidden />
                          <span>WhatsApp</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => handleCopyCancelLink(b.id)}
                          aria-label="Copiar el link para que el cliente cancele"
                          className={`${iconBtn} bg-zinc-800 hover:bg-zinc-700 text-zinc-50 border border-white/[0.1]`}
                        >
                          {copiedId === b.id ? (
                            <>
                              <Check className="w-4 h-4 text-ok" aria-hidden />
                              <span className="text-ok">¡Copiado!</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-4 h-4" aria-hidden />
                              <span>Copiar link</span>
                            </>
                          )}
                        </button>
                        {!isCancelled && !asking && (
                          <button
                            type="button"
                            onClick={() => {
                              setActionError('')
                              setConfirmingId(b.id)
                            }}
                            className={`${iconBtn} bg-danger/10 hover:bg-danger/20 text-danger border border-danger/30`}
                          >
                            <XCircle className="w-4 h-4" aria-hidden />
                            <span>Cancelar</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {asking && (
                      <div role="alertdialog" aria-label="Confirmar cancelación" className="mt-4 p-3.5 rounded-xl bg-danger/10 border border-danger/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <p className="text-base text-zinc-50">¿Cancelar el turno de {b.clientName}? El horario queda libre.</p>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => handleCancelBooking(b.id)}
                            disabled={actionLoadingId === b.id}
                            className={`${iconBtn} bg-danger text-zinc-950 font-semibold hover:brightness-110 disabled:opacity-60`}
                          >
                            {actionLoadingId === b.id ? 'Cancelando…' : 'Sí, cancelar'}
                          </button>
                          <button type="button" onClick={() => setConfirmingId(null)} className={`${iconBtn} bg-zinc-800 hover:bg-zinc-700 text-zinc-50 border border-white/[0.1]`}>
                            No
                          </button>
                        </div>
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      </div>
    </main>
  )
}

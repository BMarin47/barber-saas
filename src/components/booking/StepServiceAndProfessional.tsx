'use client'

import React from 'react'
import { motion, useReducedMotion, type Variants } from 'framer-motion'
import { Scissors, Clock, Check, Flame } from 'lucide-react'
import { SmartImage } from '@/components/ui/SmartImage'
import { ServiceItem } from '@/types/booking'

interface StepServiceAndProfessionalProps {
  services: ServiceItem[]
  selectedService: ServiceItem | null
  /** Al tocar un servicio se elige y el asistente avanza solo a Día y horario. */
  onSelectService: (service: ServiceItem) => void
  currency?: string
}

const containerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.06, delayChildren: 0.02 } },
}

const cardItemVariants: Variants = {
  hidden: { opacity: 0, y: 12 },
  visible: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 360, damping: 28 } },
}

export const StepServiceAndProfessional: React.FC<StepServiceAndProfessionalProps> = ({
  services,
  selectedService,
  onSelectService,
  currency = 'ARS',
}) => {
  const reduceMotion = useReducedMotion()

  const formatPrice = (price: number) =>
    new Intl.NumberFormat('es-AR', {
      style: 'currency',
      currency: currency === 'ARS' ? 'ARS' : 'USD',
      maximumFractionDigits: 0,
    }).format(price)

  return (
    <div className="space-y-4">
      <p className="text-sm text-zinc-300">Tocá el servicio que querés y seguimos con el día y el horario.</p>

      <motion.ul
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        className="grid grid-cols-1 md:grid-cols-3 gap-3 md:gap-4"
      >
        {services.map((service) => {
          const isSelected = selectedService?.id === service.id
          return (
            <motion.li key={service.id} variants={cardItemVariants} className="flex">
              <motion.button
                type="button"
                onClick={() => onSelectService(service)}
                aria-pressed={isSelected}
                whileTap={reduceMotion ? undefined : { scale: 0.98 }}
                className={`group relative w-full flex md:flex-col text-left overflow-hidden rounded-2xl border transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-brand-600/10 border-brand-500 ring-2 ring-brand-500/70'
                    : 'bg-white/[0.03] border-white/[0.1] hover:border-white/25 hover:bg-white/[0.05]'
                }`}
              >
                {/* Foto del servicio */}
                <div className="relative w-28 sm:w-36 md:w-full md:h-44 shrink-0 self-stretch bg-zinc-900 min-h-28">
                  <SmartImage
                    src={service.imageUrl}
                    alt={service.name}
                    sizes="(max-width: 768px) 144px, 280px"
                    className="transition-transform duration-500 group-hover:scale-105"
                    fallback={
                      <span className="w-12 h-12 rounded-2xl bg-brand-600/15 border border-brand-500/30 flex items-center justify-center">
                        <Scissors className="w-6 h-6 text-brand-400" aria-hidden />
                      </span>
                    }
                  />
                  <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-zinc-950/60 to-transparent md:from-zinc-950/70" />
                  {service.popular && (
                    <span className="absolute top-2 left-2 inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-semibold bg-brand-600 text-on-brand">
                      <Flame className="w-3 h-3" aria-hidden /> Más pedido
                    </span>
                  )}
                </div>

                {/* Datos */}
                <div className="flex-1 min-w-0 p-3.5 sm:p-4 flex flex-col justify-between gap-2">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-lg font-semibold leading-snug text-zinc-50">{service.name}</h3>
                      <span
                        aria-hidden
                        className={`w-6 h-6 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                          isSelected ? 'bg-brand-600 border-brand-400 text-on-brand' : 'border-zinc-600'
                        }`}
                      >
                        {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-zinc-300 leading-relaxed line-clamp-2">{service.description}</p>
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-1">
                    <span className="inline-flex items-center gap-1.5 text-sm text-zinc-300">
                      <Clock className="w-4 h-4 text-zinc-400" aria-hidden />
                      {service.duration} min
                    </span>
                    <span className={`text-xl font-bold tracking-tight ${isSelected ? 'text-brand-300' : 'text-zinc-50'}`}>
                      {formatPrice(service.price)}
                    </span>
                  </div>
                </div>
              </motion.button>
            </motion.li>
          )
        })}
      </motion.ul>
    </div>
  )
}

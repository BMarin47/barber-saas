'use client'

import React from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Check, ChevronDown, Pencil, type LucideIcon } from 'lucide-react'

interface StepPanelProps {
  n: number
  title: string
  icon: LucideIcon
  active: boolean
  complete: boolean
  enabled: boolean
  /** Resumen en una línea cuando el paso está cerrado y completo. */
  summary?: React.ReactNode
  /** Texto cuando el paso está cerrado y todavía sin completar. */
  hint: string
  onToggle: () => void
  panelRef: React.RefObject<HTMLDivElement | null>
  /** Contenido; sólo se monta cuando el panel está activo. */
  children?: React.ReactNode
}

/** Un paso del asistente: encabezado táctil (mín. 64 px) + contenido que se despliega. */
export const StepPanel: React.FC<StepPanelProps> = ({
  n,
  title,
  icon: Icon,
  active,
  complete,
  enabled,
  summary,
  hint,
  onToggle,
  panelRef,
  children,
}) => {
  const done = complete && !active
  return (
    <div ref={panelRef} className="scroll-mt-20">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={active}
        aria-disabled={!enabled}
        className={`w-full min-h-16 px-4 sm:px-5 py-3 flex items-center gap-3.5 text-left transition-colors ${
          !enabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'
        } ${active ? 'bg-zinc-900/80' : enabled ? 'hover:bg-white/[0.03]' : ''}`}
      >
        <span
          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 text-sm font-bold border transition-colors ${
            done
              ? 'bg-ok/15 border-ok/40 text-ok'
              : active
              ? 'bg-brand-600 border-brand-400 text-on-brand'
              : 'bg-zinc-800 border-white/[0.08] text-zinc-300'
          }`}
        >
          {done ? <Check className="w-4 h-4 stroke-[3]" aria-hidden /> : n}
        </span>

        <span className="min-w-0 flex-1">
          <span className={`flex items-center gap-2 text-base font-semibold ${active || complete ? 'text-zinc-50' : 'text-zinc-300'}`}>
            <Icon className="w-4 h-4 text-brand-400 shrink-0" aria-hidden />
            <span className="truncate">{title}</span>
          </span>
          {!active && (
            <span className="block text-sm text-zinc-300 truncate mt-0.5">
              {complete && summary ? summary : <span className="text-zinc-400">{hint}</span>}
            </span>
          )}
        </span>

        {done && (
          <span className="inline-flex items-center gap-1 text-sm text-brand-300 shrink-0">
            <Pencil className="w-3.5 h-3.5" aria-hidden />
            <span className="hidden sm:inline">Cambiar</span>
          </span>
        )}
        <ChevronDown
          aria-hidden
          className={`w-5 h-5 shrink-0 transition-transform duration-200 ${active ? 'rotate-180 text-brand-400' : 'text-zinc-400'}`}
        />
      </button>

      <AnimatePresence initial={false}>
        {active && children && (
          <motion.div
            key="content"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1, transition: { height: { type: 'spring', stiffness: 300, damping: 32 }, opacity: { duration: 0.18 } } }}
            exit={{ height: 0, opacity: 0, transition: { height: { duration: 0.18, ease: 'easeOut' }, opacity: { duration: 0.12 } } }}
            className="overflow-hidden border-t border-white/[0.06]"
          >
            <div className="p-4 sm:p-6">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

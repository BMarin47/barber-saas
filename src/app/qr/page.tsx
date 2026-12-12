'use client'

import React, { useState, useRef } from 'react'
import Link from 'next/link'
import QRCode from 'react-qr-code'
import {
  Scissors,
  Download,
  Copy,
  Printer,
  Check,
  ArrowLeft,
  ExternalLink,
} from 'lucide-react'
import { mockTenant } from '@/data/mock-tenant'
import { brandStyle } from '@/theme/brand'

export default function QrGeneratorPage() {
  const [appUrl] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const origin = window.location.origin
      if (origin && !origin.includes('localhost')) {
        return origin
      }
    }
    return 'https://barber-saas-nu.vercel.app'
  })
  const [copied, setCopied] = useState<boolean>(false)
  const qrContainerRef = useRef<HTMLDivElement>(null)

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(appUrl)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch (err) {
      console.error('Error copying to clipboard:', err)
    }
  }

  // Descarga optimizada en formato SVG (Vectorial infinito)
  const handleDownloadSvg = () => {
    if (!qrContainerRef.current) return
    const svgElement = qrContainerRef.current.querySelector('svg')
    if (!svgElement) return

    const svgData = new XMLSerializer().serializeToString(svgElement)
    const svgBlob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' })
    const svgUrl = URL.createObjectURL(svgBlob)

    const downloadLink = document.createElement('a')
    downloadLink.href = svgUrl
    downloadLink.download = 'barber-app-qr.svg'
    document.body.appendChild(downloadLink)
    downloadLink.click()
    document.body.removeChild(downloadLink)
    URL.revokeObjectURL(svgUrl)
  }

  // Descarga en formato PNG de Alta Resolución (1024x1024) para cartelería e impresión
  const handleDownloadPng = () => {
    if (!qrContainerRef.current) return
    const svgElement = qrContainerRef.current.querySelector('svg')
    if (!svgElement) return

    const svgData = new XMLSerializer().serializeToString(svgElement)
    const svgBlob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' })
    const URLObject = window.URL || window.webkitURL || window
    const blobURL = URLObject.createObjectURL(svgBlob)

    const img = new Image()
    img.onload = () => {
      const canvas = document.createElement('canvas')
      const targetSize = 1024
      const padding = 80

      canvas.width = targetSize
      canvas.height = targetSize
      const ctx = canvas.getContext('2d')
      if (!ctx) return

      // Fondo blanco puro con esquinas suaves para óptimo contraste de lectura
      ctx.fillStyle = '#FFFFFF'
      ctx.fillRect(0, 0, targetSize, targetSize)

      // Dibujar QR centrado
      const qrSize = targetSize - padding * 2
      ctx.drawImage(img, padding, padding, qrSize, qrSize)

      // Convertir a PNG y descargar
      const pngUrl = canvas.toDataURL('image/png')
      const downloadLink = document.createElement('a')
      downloadLink.href = pngUrl
      downloadLink.download = 'barber-app-qr-impresion.png'
      document.body.appendChild(downloadLink)
      downloadLink.click()
      document.body.removeChild(downloadLink)
      URLObject.revokeObjectURL(blobURL)
    }
    img.src = blobURL
  }

  const handlePrint = () => {
    window.print()
  }

  const btn = 'min-h-12 px-3 rounded-xl font-semibold text-base flex items-center justify-center gap-2 transition-colors cursor-pointer'

  return (
    <main
      style={brandStyle(mockTenant.primaryColor)}
      className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col items-center px-4 py-6 sm:py-10 relative overflow-hidden print:bg-white print:text-black"
    >
      <div aria-hidden className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[320px] opacity-[0.1] blur-[120px] bg-brand-600 rounded-full pointer-events-none print:hidden" />

      <div className="relative w-full max-w-md mb-5 print:hidden">
        <Link
          href="/"
          className="inline-flex items-center gap-2 min-h-11 px-4 rounded-xl bg-zinc-900/60 border border-white/[0.12] text-base font-medium text-zinc-100 hover:border-white/30 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden />
          <span>Volver</span>
        </Link>
      </div>

      <div className="relative w-full max-w-md">
        <div className="rounded-3xl bg-zinc-900/60 border border-white/[0.12] p-6 sm:p-8 text-center space-y-6 print:bg-white print:border-none print:p-0">
          <div className="space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-brand-600 text-on-brand flex items-center justify-center mx-auto print:hidden">
              <Scissors className="w-6 h-6" aria-hidden />
            </div>
            <h1 className="font-display text-3xl font-semibold text-zinc-50 print:text-black text-balance">{mockTenant.name}</h1>
            <p className="text-base text-zinc-300 print:text-zinc-700">Escaneá con tu celular y reservá tu turno en segundos.</p>
          </div>

          <div className="flex justify-center">
            <div ref={qrContainerRef} className="p-5 bg-white rounded-3xl inline-block print:p-4">
              <QRCode
                value={appUrl}
                size={220}
                style={{ height: 'auto', maxWidth: '100%', width: '100%' }}
                viewBox="0 0 256 256"
                level="H"
                aria-label={`Código QR para reservar turno en ${mockTenant.name}`}
              />
            </div>
          </div>

          <div className="rounded-xl bg-zinc-950/60 border border-white/[0.1] pl-4 pr-1 text-sm flex items-center justify-between gap-2 print:hidden">
            <span className="truncate font-mono text-zinc-200 py-3">{appUrl}</span>
            <a
              href={appUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-brand-300 hover:text-brand-400 shrink-0 w-11 h-11 flex items-center justify-center"
              aria-label="Abrir el enlace"
            >
              <ExternalLink className="w-4 h-4" aria-hidden />
            </a>
          </div>

          <div className="space-y-2.5 print:hidden">
            <button type="button" onClick={handleDownloadPng} className={`${btn} w-full bg-brand-600 hover:bg-brand-500 text-on-brand`}>
              <Download className="w-5 h-5" aria-hidden />
              <span>Descargar para imprimir (PNG)</span>
            </button>
            <div className="grid grid-cols-2 gap-2.5">
              <button type="button" onClick={handleCopyLink} className={`${btn} bg-zinc-800 hover:bg-zinc-700 text-zinc-50 border border-white/[0.1]`}>
                {copied ? (
                  <>
                    <Check className="w-5 h-5 text-ok" aria-hidden />
                    <span className="text-ok">¡Copiado!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-5 h-5" aria-hidden />
                    <span>Copiar enlace</span>
                  </>
                )}
              </button>
              <button type="button" onClick={handlePrint} className={`${btn} bg-zinc-800 hover:bg-zinc-700 text-zinc-50 border border-white/[0.1]`}>
                <Printer className="w-5 h-5" aria-hidden />
                <span>Imprimir</span>
              </button>
            </div>
            <button type="button" onClick={handleDownloadSvg} className="w-full min-h-11 text-sm text-zinc-300 hover:text-zinc-50 underline underline-offset-4 cursor-pointer">
              Descargar en SVG (para diseñadores)
            </button>
          </div>
        </div>

        <p className="text-center text-sm text-zinc-300 mt-4 print:hidden">
          Ideal para el mostrador, la sala de espera o las tarjetas del local.
        </p>
      </div>
    </main>
  )
}

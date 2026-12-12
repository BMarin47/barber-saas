'use client'

import React, { useState } from 'react'
import Image from 'next/image'

interface SmartImageProps {
  src?: string | null
  alt: string
  sizes: string
  className?: string
  priority?: boolean
  /** Qué mostrar si no hay imagen o no carga (iniciales, ícono, etc.). */
  fallback: React.ReactNode
}

/** Imagen que llena su contenedor (que debe ser `relative`) con un respaldo prolijo si falta o falla. */
export const SmartImage: React.FC<SmartImageProps> = ({ src, alt, sizes, className = '', priority, fallback }) => {
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const failed = !src || failedSrc === src

  if (failed) {
    return <div className="absolute inset-0 flex items-center justify-center">{fallback}</div>
  }

  return (
    <Image
      src={src}
      alt={alt}
      fill
      sizes={sizes}
      priority={priority}
      className={`object-cover ${className}`}
      onError={() => setFailedSrc(src)}
    />
  )
}

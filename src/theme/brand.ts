import type { CSSProperties } from 'react'

/** Color de marca por defecto si el negocio no definió uno válido. */
export const DEFAULT_BRAND = '#D4A24C'

function parseHex(hex: string): [number, number, number] | null {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim())
  if (!m) return null
  let h = m[1]
  if (h.length === 3) h = h.split('').map((c) => c + c).join('')
  const n = parseInt(h, 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function luminance([r, g, b]: [number, number, number]): number {
  const f = (v: number) => {
    const s = v / 255
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
  }
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
}

function contrast(l1: number, l2: number): number {
  const [a, b] = l1 > l2 ? [l1, l2] : [l2, l1]
  return (a + 0.05) / (b + 0.05)
}

/** Texto (claro u oscuro) con mejor contraste sobre el color de marca. */
export function textOnBrand(hex: string): string {
  const rgb = parseHex(hex) ?? parseHex(DEFAULT_BRAND)!
  const l = luminance(rgb)
  return contrast(l, luminance([255, 255, 255])) >= contrast(l, luminance([22, 17, 10])) ? '#ffffff' : '#16110a'
}

/** Variables CSS del tema del negocio. Se aplican en el contenedor de la página. */
export function brandStyle(primaryColor?: string | null): CSSProperties {
  const color = primaryColor && parseHex(primaryColor) ? primaryColor : DEFAULT_BRAND
  return { '--brand': color, '--brand-on': textOnBrand(color) } as CSSProperties
}

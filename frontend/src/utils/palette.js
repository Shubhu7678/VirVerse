// Custom colour themes. A person picks three colours (background, text, accent); every other colour the app
// uses is worked out from them, so any combination stays readable and consistent.

const clamp = (n, min, max) => Math.min(Math.max(n, min), max)

export const isHex = (value) => /^#[0-9a-f]{6}$/i.test(value)

function toRgb(hex) {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

const toHex = (rgb) => `#${rgb.map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('')}`

/** Blends `a` towards `b`: amount 0 is all `a`, 1 is all `b`. */
export function mix(a, b, amount) {
  const [r1, g1, b1] = toRgb(a)
  const [r2, g2, b2] = toRgb(b)
  return toHex([r1 + (r2 - r1) * amount, g1 + (g2 - g1) * amount, b1 + (b2 - b1) * amount])
}

// WCAG relative luminance and contrast ratio.
function luminance(hex) {
  const [r, g, b] = toRgb(hex).map((v) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

export const isDarkColor = (hex) => contrast(hex, '#ffffff') > contrast(hex, '#000000')
const readableOn = (hex) => (contrast(hex, '#000000') >= contrast(hex, '#ffffff') ? '#000000' : '#ffffff')

/** All the CSS variables for a palette, plus whether it is a dark theme. */
export function buildTokens({ bg, text, accent }) {
  const dark = isDarkColor(bg)
  const level = (darkAmount, lightAmount) => (dark ? darkAmount : lightAmount)
  const status = dark
    ? { success: '#5fd38a', warn: '#eab308', danger: '#f87171' }
    : { success: '#15803d', warn: '#a16207', danger: '#b91c1c' }
  const accentFg = readableOn(accent)
  const accentHover = mix(accent, text, 0.18)

  return {
    dark,
    vars: {
      '--bg': bg,
      '--surface': mix(bg, text, level(0.05, 0)),
      '--surface-2': mix(bg, text, level(0.09, 0.04)),
      '--inset': mix(bg, text, level(0.14, 0.08)),
      '--line': mix(bg, text, level(0.17, 0.1)),
      '--line-strong': mix(bg, text, level(0.28, 0.18)),
      '--fg': text,
      '--fg-muted': mix(text, bg, level(0.3, 0.22)),
      '--fg-subtle': mix(text, bg, level(0.4, 0.32)),
      '--accent': accent,
      '--accent-hover': accentHover,
      '--accent-fg': accentFg,
      '--accent-soft': `${accent}1a`,
      '--accent-border': `${accent}40`,
      // Accent used as text needs to stand out from the background; fall back to the text colour if it does not.
      '--accent-text': contrast(accent, bg) >= 3 ? accent : text,
      '--cta': accent,
      '--cta-fg': accentFg,
      '--cta-hover': accentHover,
      '--success': status.success,
      '--success-soft': mix(bg, status.success, 0.14),
      '--warn': status.warn,
      '--warn-soft': mix(bg, status.warn, 0.14),
      '--danger': status.danger,
      '--danger-soft': mix(bg, status.danger, 0.14),
      '--overlay': dark ? 'rgb(0 0 0 / 0.65)' : 'rgb(0 0 0 / 0.4)',
      '--pop-shadow': dark
        ? '0 16px 40px -8px rgb(0 0 0 / 0.7), 0 2px 6px rgb(0 0 0 / 0.5)'
        : '0 12px 32px -8px rgb(0 0 0 / 0.18), 0 2px 6px rgb(0 0 0 / 0.06)',
    },
  }
}

/** Is the text readable on the background? 4.5 is the usual minimum for body text. */
export const textContrast = ({ bg, text }) => contrast(bg, text)

export const PRESETS = [
  { id: 'midnight', name: 'Midnight', emoji: '🌙', bg: '#000000', text: '#f5f5f7', accent: '#f5f5f7' },
  { id: 'paper', name: 'Paper', emoji: '📄', bg: '#ffffff', text: '#1d1d1f', accent: '#171717' },
  { id: 'ocean', name: 'Ocean', emoji: '🌊', bg: '#0a1220', text: '#e6f1ff', accent: '#38bdf8' },
  { id: 'forest', name: 'Forest', emoji: '🌲', bg: '#0b1410', text: '#e7f5ec', accent: '#4ade80' },
  { id: 'sunset', name: 'Sunset', emoji: '🌇', bg: '#180f0d', text: '#fdeee6', accent: '#fb923c' },
  { id: 'grape', name: 'Grape', emoji: '🍇', bg: '#120d1f', text: '#efe9ff', accent: '#a78bfa' },
  { id: 'sand', name: 'Sand', emoji: '🏖️', bg: '#faf6ef', text: '#2b2118', accent: '#b45309' },
  { id: 'mint', name: 'Mint', emoji: '🍃', bg: '#f3fbf8', text: '#10241e', accent: '#0d9488' },
]

const KEY = 'virvese:palette'
const VARS_KEY = 'virvese:theme-vars'

const valid = (p) => p && isHex(p.bg) && isHex(p.text) && isHex(p.accent)

export function readPalette() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY))
    return valid(saved) ? { id: typeof saved.id === 'string' ? saved.id : 'custom', bg: saved.bg, text: saved.text, accent: saved.accent } : null
  } catch {
    return null
  }
}

// The computed variables are stored too, so the page can apply them before it first paints (see index.html).
export function writePalette(palette) {
  try {
    if (!palette) {
      localStorage.removeItem(KEY)
      localStorage.removeItem(VARS_KEY)
      return
    }
    localStorage.setItem(KEY, JSON.stringify(palette))
    const { vars, dark } = buildTokens(palette)
    localStorage.setItem(VARS_KEY, JSON.stringify({ vars, dark }))
  } catch {
    // storage unavailable: the palette still applies for this session
  }
}

export const PALETTE_VARS = Object.keys(buildTokens(PRESETS[0]).vars)

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { PALETTE_VARS, buildTokens, readPalette, writePalette } from '../utils/palette'

const KEY = 'virvese:theme'
const ThemeContext = createContext(null)

// Dark is the default; an existing saved choice (including the old editor-theme key) wins.
function readInitial() {
  try {
    const saved = localStorage.getItem(KEY) || localStorage.getItem('virvese:editor-theme')
    return saved === 'light' ? 'light' : 'dark'
  } catch {
    return 'dark'
  }
}

export function ThemeProvider({ children }) {
  const [mode, setMode] = useState(readInitial)
  // A custom colour palette, when the person has made one. It replaces the plain light/dark colours.
  const [palette, setPaletteState] = useState(readPalette)
  const tokens = useMemo(() => (palette ? buildTokens(palette) : null), [palette])
  const theme = tokens ? (tokens.dark ? 'dark' : 'light') : mode

  useEffect(() => {
    const root = document.documentElement
    root.classList.toggle('dark', theme === 'dark')
    root.style.colorScheme = theme
    for (const name of PALETTE_VARS) {
      if (tokens) root.style.setProperty(name, tokens.vars[name])
      else root.style.removeProperty(name)
    }
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', tokens ? tokens.vars['--bg'] : theme === 'dark' ? '#000000' : '#ffffff')
  }, [theme, tokens])

  const setTheme = useCallback((next) => {
    setMode(next)
    try {
      localStorage.setItem(KEY, next)
    } catch {
      // storage unavailable: the theme still applies for this session
    }
  }, [])

  const setPalette = useCallback((next) => {
    setPaletteState(next)
    writePalette(next)
  }, [])

  // With a custom palette, the light/dark button goes back to the plain theme on the other side.
  const toggle = useCallback(() => {
    const next = theme === 'dark' ? 'light' : 'dark'
    if (palette) setPalette(null)
    setTheme(next)
  }, [theme, palette, setPalette, setTheme])

  const value = useMemo(() => ({ theme, setTheme, toggle, palette, setPalette }), [theme, setTheme, toggle, palette, setPalette])

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useTheme() {
  return useContext(ThemeContext)
}

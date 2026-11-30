import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useAuth } from './AuthContext'
import { useTheme } from './ThemeContext'
import { savePreferences } from '../api/preferences'

const ThemeSyncContext = createContext({ status: 'idle' })

const SAVE_DELAY = 600
const keyOf = (palette) => (palette ? JSON.stringify([palette.id, palette.bg, palette.text, palette.accent]) : 'null')

/**
 * Keeps the colour theme on the person's account. When someone signs in, their saved theme is applied.
 * After that, every change they make is saved a moment later. `status` is idle, saving, saved or error.
 */
export function ThemeSyncProvider({ children }) {
  const { user } = useAuth()
  const { palette, setPalette } = useTheme()
  const userId = user?.id
  const [status, setStatus] = useState('idle')
  // The palette the account is known to hold. Undefined until the account has been read.
  const synced = useRef(undefined)

  // Signing in (or switching account): the account's theme wins over whatever this browser had.
  useEffect(() => {
    if (!user) {
      synced.current = undefined
      return
    }
    const account = user.preferences?.palette ?? null
    synced.current = keyOf(account)
    setPalette(account)
    setStatus('idle')
    // Only when the person changes: later edits must not be overwritten by the copy loaded at sign-in.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId])

  useEffect(() => {
    if (!userId || synced.current === undefined) return undefined
    const key = keyOf(palette)
    if (key === synced.current) return undefined
    const timer = setTimeout(async () => {
      setStatus('saving')
      try {
        await savePreferences({ palette })
        synced.current = key
        setStatus('saved')
      } catch {
        setStatus('error')
      }
    }, SAVE_DELAY)
    return () => clearTimeout(timer)
  }, [palette, userId])

  const value = useMemo(() => ({ status }), [status])
  return <ThemeSyncContext.Provider value={value}>{children}</ThemeSyncContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useThemeSync() {
  return useContext(ThemeSyncContext)
}

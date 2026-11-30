import { useEffect, useState } from 'react'
import { fetchPresence } from '../api/chat'

const EVERY_MS = 30000

/** Member and online counts for the chat sidebar. Refreshed every 30 s, and not at all while the tab is hidden. */
export default function usePresence() {
  const [data, setData] = useState(null)

  useEffect(() => {
    let cancelled = false
    let timer = null
    const load = async () => {
      clearTimeout(timer)
      if (document.hidden) return
      try {
        const next = await fetchPresence()
        if (!cancelled) setData(next)
      } catch { /* the sidebar is an extra: stay quiet and keep the last numbers */ }
      if (!cancelled) timer = setTimeout(load, EVERY_MS)
    }
    const onVisibility = () => { if (!document.hidden) load(); else clearTimeout(timer) }
    document.addEventListener('visibilitychange', onVisibility)
    load()
    return () => {
      cancelled = true
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [])

  return data
}

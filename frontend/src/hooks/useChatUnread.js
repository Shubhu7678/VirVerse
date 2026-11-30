import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { fetchUnread } from '../api/chat'

const EVERY_MS = 60000
const keyFor = (userId) => `virverse:chatSeen:${userId}`
const read = (key) => { try { return Number(localStorage.getItem(key)) || 0 } catch { return 0 } }
const write = (key, value) => { try { localStorage.setItem(key, String(value)) } catch { /* storage blocked: the badge just resets */ } }

/**
 * Number of chat messages from other people since you last had the chat open (0 to 10, where 10 means "10+").
 * One tiny count request a minute, none while the tab is hidden or the chat is open.
 */
export default function useChatUnread(userId) {
  const { pathname } = useLocation()
  const inChat = pathname === '/chat'
  const [count, setCount] = useState(0)

  useEffect(() => {
    if (!userId) return undefined
    const key = keyFor(userId)
    if (inChat) {
      write(key, Date.now())
      return () => write(key, Date.now()) // leaving the chat counts as having seen it all
    }
    if (!read(key)) write(key, Date.now()) // first visit: older messages are not "new"

    let cancelled = false
    let timer = null
    const load = async () => {
      clearTimeout(timer)
      if (document.hidden) return
      try {
        const next = await fetchUnread(read(key))
        if (!cancelled) setCount(next)
      } catch { /* a badge is an extra: stay quiet */ }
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
  }, [userId, inChat])

  return inChat ? 0 : count
}

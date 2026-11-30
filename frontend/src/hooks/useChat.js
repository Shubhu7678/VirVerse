import { useCallback, useEffect, useRef, useState } from 'react'
import { fetchChat } from '../api/chat'
import { getErrorMessage } from '../api/client'

const FAST_MS = 4000
const SLOW_MS = 15000
// After this long with nothing new, polling slows down so a quiet room costs almost nothing.
const QUIET_AFTER_MS = 60000
const KEEP = 100

/**
 * Polls the chat while the tab is visible. Hidden tabs make no requests at all, and a quiet room is polled
 * every 15 s instead of every 4 s. `refresh` polls right away (used after sending a message).
 */
export default function useChat() {
  const [messages, setMessages] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const poll = useRef({ refresh: () => {} })

  useEffect(() => {
    let cancelled = false
    let timer = null
    let busy = false
    let list = []
    let lastChange = Date.now()
    let rev = 0

    const schedule = () => {
      clearTimeout(timer)
      if (cancelled || document.hidden) return
      timer = setTimeout(tick, Date.now() - lastChange > QUIET_AFTER_MS ? SLOW_MS : FAST_MS)
    }

    async function tick() {
      if (busy || cancelled || document.hidden) return
      busy = true
      try {
        const data = await fetchChat(list.at(-1)?.id, list.length, rev)
        if (cancelled) return
        rev = data.rev ?? 0
        if (data.full && !(list.length === 0 && data.messages.length === 0)) {
          // Something changed that a poll cannot describe (a removal or a reaction): replace our copy.
          list = data.messages
          lastChange = Date.now()
          setMessages(list)
        } else if (data.messages.length) {
          const known = new Set(list.map((m) => m.id))
          list = [...list, ...data.messages.filter((m) => !known.has(m.id))].slice(-KEEP)
          lastChange = Date.now()
          setMessages(list)
        }
        setError('')
      } catch (err) {
        if (!cancelled) setError(getErrorMessage(err, 'Could not load the chat'))
      } finally {
        busy = false
        if (!cancelled) setLoading(false)
        schedule()
      }
    }

    const onVisibility = () => {
      if (document.hidden) clearTimeout(timer)
      else tick()
    }
    poll.current.refresh = () => { lastChange = Date.now(); clearTimeout(timer); tick() }
    document.addEventListener('visibilitychange', onVisibility)
    tick()

    return () => {
      cancelled = true
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [])

  const refresh = useCallback(() => poll.current.refresh(), [])
  return { messages, loading, error, refresh }
}

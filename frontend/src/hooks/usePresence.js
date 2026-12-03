import { useEffect, useState } from 'react'
import { reportPresence } from '../api/chat'

const EVERY_MS = 30000
// Wait this long after a page change before reporting it, so clicking through pages sends one request.
const SETTLE_MS = 1500

// One shared feed for the whole app: the top bar, the dashboard and the chat all read the same data, so
// the server sees one request every 30 s per tab, not one per component. Hidden tabs send nothing.
let data = null
let path = null
let timer = null
const listeners = new Set()

async function load() {
  clearTimeout(timer)
  if (!listeners.size || document.hidden) return
  try {
    data = await reportPresence(path ?? window.location.pathname)
    listeners.forEach((listener) => listener(data))
  } catch { /* presence is an extra: keep the last numbers */ }
  if (listeners.size) timer = setTimeout(load, EVERY_MS)
}

const onVisibility = () => { if (document.hidden) clearTimeout(timer); else load() }

/** Tells the server which page this tab is on now. Called by the app layout on every route change. */
export function reportPage(pathname) {
  if (pathname === path) return
  const first = path === null
  path = pathname
  // The first load already sends the page it opened on.
  if (first || !listeners.size) return
  clearTimeout(timer)
  timer = setTimeout(load, SETTLE_MS)
}

/** Member and online counts, and who is online doing what. */
export default function usePresence() {
  const [state, setState] = useState(data)
  useEffect(() => {
    listeners.add(setState)
    if (listeners.size === 1) {
      document.addEventListener('visibilitychange', onVisibility)
      load()
    } else if (data) setState(data)
    return () => {
      listeners.delete(setState)
      if (!listeners.size) {
        clearTimeout(timer)
        document.removeEventListener('visibilitychange', onVisibility)
      }
    }
  }, [])
  return state
}

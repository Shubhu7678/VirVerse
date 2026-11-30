import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { trackPageview } from '../utils/analytics'

/** Sends a page view on every route change; the tracker itself ignores signed-in pages. */
export default function PageTracker() {
  const { pathname } = useLocation()
  useEffect(() => { trackPageview(pathname) }, [pathname])
  return null
}

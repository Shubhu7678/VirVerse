// Privacy-friendly traffic analytics with Plausible (no cookies, no personal data). It is off until
// VITE_PLAUSIBLE_DOMAIN is set, and only the public pages are ever reported, never the signed-in app.
const DOMAIN = import.meta.env.VITE_PLAUSIBLE_DOMAIN
const SRC = import.meta.env.VITE_PLAUSIBLE_SRC || 'https://plausible.io/js/script.manual.js'

// Pages a visitor sees before having an account. Reset-password links carry a secret token, so they are not here.
const PUBLIC_PATHS = new Set(['/', '/login', '/signup'])

let loaded = false
function load() {
  if (loaded || !DOMAIN || typeof document === 'undefined') return
  loaded = true
  window.plausible = window.plausible || function plausible() { (window.plausible.q = window.plausible.q || []).push(arguments) }
  const script = document.createElement('script')
  script.defer = true
  script.dataset.domain = DOMAIN
  script.src = SRC
  document.head.appendChild(script)
}

/** Reports a page view for the public pages. The visit's source and utm_* tags come from the landing URL. */
export function trackPageview(pathname) {
  if (!DOMAIN || !PUBLIC_PATHS.has(pathname)) return
  load()
  window.plausible('pageview')
}

/** A goal such as "Signup". Only works once a public page has been viewed (the script is loaded then). */
export function trackEvent(name, props) {
  if (!DOMAIN || !loaded) return
  window.plausible(name, props ? { props } : undefined)
}

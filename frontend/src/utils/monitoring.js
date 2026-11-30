// Error monitoring with Sentry. It is off until VITE_SENTRY_DSN is set. The Sentry code is loaded in the background,
// so it never delays the first paint. No cookies, no emails: only a user id, and secret URLs are cleaned first.
const DSN = import.meta.env?.VITE_SENTRY_DSN

const SECRET_QUERY = /([?&](?:token|t|u|code|password|key|secret|slug)=)[^&#\s]*/gi
const SHARE_PATH = /(\/(?:s|public\/profile)\/)[A-Za-z0-9_-]{8,}/g

/** Removes secrets from a URL or message: reset tokens, query secrets and shareable-profile links. */
export function cleanUrl(value) {
  return typeof value === 'string' ? value.replace(SECRET_QUERY, '$1[removed]').replace(SHARE_PATH, '$1[removed]') : value
}

/** Runs on every event before it leaves the browser. */
export function scrubEvent(event) {
  if (event.request) {
    delete event.request.cookies
    delete event.request.headers
    delete event.request.data
    delete event.request.query_string
    if (event.request.url) event.request.url = cleanUrl(event.request.url)
  }
  if (event.user) event.user = event.user.id ? { id: String(event.user.id) } : undefined
  for (const crumb of event.breadcrumbs ?? []) {
    if (crumb.data?.url) crumb.data.url = cleanUrl(crumb.data.url)
    if (crumb.data?.to) crumb.data.to = cleanUrl(crumb.data.to)
    if (crumb.data?.from) crumb.data.from = cleanUrl(crumb.data.from)
    if (typeof crumb.message === 'string') crumb.message = cleanUrl(crumb.message)
  }
  if (event.transaction) event.transaction = cleanUrl(event.transaction)
  for (const value of event.exception?.values ?? []) if (value.value) value.value = cleanUrl(value.value)
  return event
}

// Noise that is not a bug in our code.
const IGNORED = [
  /ResizeObserver loop/i,
  /Non-Error promise rejection captured/i,
  /^Network Error$/i, // the student was offline
  /Request aborted|canceled|AbortError/i,
  /Failed to fetch dynamically imported module|Importing a module script failed/i, // a deploy happened while the tab was open
  /Loading chunk \d+ failed|Load failed/i,
]

let sentry = null
let starting = null
const pendingUser = { id: undefined }

/** Starts monitoring once. Safe to call many times, and a no-op without a DSN. */
export function initMonitoring() {
  if (!DSN || starting) return starting
  starting = import('@sentry/react').then((Sentry) => {
    Sentry.init({
      dsn: DSN,
      environment: import.meta.env.VITE_SENTRY_ENVIRONMENT || import.meta.env.MODE,
      release: import.meta.env.VITE_RELEASE || undefined,
      sendDefaultPii: false,
      tracesSampleRate: 0, // errors only
      ignoreErrors: IGNORED,
      denyUrls: [/extensions\//i, /^chrome:\/\//i, /^moz-extension:\/\//i, /^safari-(web-)?extension:\/\//i],
      beforeSend: scrubEvent,
    })
    sentry = Sentry
    if (pendingUser.id !== undefined) Sentry.setUser(pendingUser.id ? { id: String(pendingUser.id) } : null)
  }).catch(() => { /* blocked by an ad blocker or offline: the app works without it */ })
  return starting
}

/** Sends an error we caught ourselves (for example in an error boundary). Never throws. */
export function reportError(error, context) {
  try {
    if (!sentry) return
    sentry.withScope((scope) => {
      if (context) scope.setContext('details', context)
      sentry.captureException(error)
    })
  } catch { /* monitoring must never break the app */ }
}

/** Marks who is signed in, by id only. Pass null on sign-out. */
export function setMonitoringUser(id) {
  pendingUser.id = id ?? null
  try { sentry?.setUser(id ? { id: String(id) } : null) } catch { /* ignore */ }
}

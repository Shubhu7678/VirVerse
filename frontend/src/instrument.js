// Imported first by main.jsx, so Sentry can capture errors that happen while the app starts.
// The DSN is public by design: it can only send events in, never read them. It is used for production builds only,
// so errors from local development never reach the project. Set VITE_SENTRY_DSN to override it, or to an empty value to turn reporting off.
import * as Sentry from '@sentry/react'
import { scrubEvent } from './utils/scrub'

const DEFAULT_DSN = 'https://8dbd8385ee25377e87c6e38507cc534a@o4512520996323328.ingest.us.sentry.io/4512521028567040'
const dsn = import.meta.env.VITE_SENTRY_DSN ?? (import.meta.env.PROD ? DEFAULT_DSN : '')

// Noise that is not a bug in our code.
const IGNORED = [
  /ResizeObserver loop/i,
  /Non-Error promise rejection captured/i,
  /^Network Error$/i, // the student was offline
  /Request aborted|canceled|AbortError/i,
  /Failed to fetch dynamically imported module|Importing a module script failed/i, // a deploy happened while the tab was open
  /Loading chunk \d+ failed|Load failed/i,
]

if (dsn) {
  Sentry.init({
    dsn,
    environment: import.meta.env.VITE_SENTRY_ENVIRONMENT || import.meta.env.MODE,
    release: import.meta.env.VITE_RELEASE || undefined,
    sendDefaultPii: false, // no cookies, no IP address, no email
    tracesSampleRate: 0, // errors only
    ignoreErrors: IGNORED,
    denyUrls: [/extensions\//i, /^chrome:\/\//i, /^moz-extension:\/\//i, /^safari-(web-)?extension:\/\//i],
    beforeSend: scrubEvent,
  })
}

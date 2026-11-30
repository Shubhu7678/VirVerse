import * as Sentry from '@sentry/react'

// Helpers on top of Sentry (started in src/instrument.js). Everything is a harmless no-op when Sentry is off.

/** Sends an error we caught ourselves but that someone should look at. Never throws. */
export function reportError(error, context) {
  try {
    Sentry.withScope((scope) => {
      if (context) scope.setContext('details', context)
      Sentry.captureException(error)
    })
  } catch { /* monitoring must never break the app */ }
}

/** Marks who is signed in, by id only. Pass null on sign-out. */
export function setMonitoringUser(id) {
  try { Sentry.setUser(id ? { id: String(id) } : null) } catch { /* ignore */ }
}

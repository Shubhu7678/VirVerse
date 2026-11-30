import * as Sentry from '@sentry/node';

// Error monitoring with Sentry. It does nothing until SENTRY_DSN is set, so local development and tests stay quiet.
// Privacy: no cookies, no request bodies (they hold passwords and students' code), no emails or IP addresses.

const SECRET_QUERY = /([?&](?:token|t|u|code|password|key|secret|slug)=)[^&#\s]*/gi;
const SHARE_PATH = /(\/(?:s|public\/profile)\/)[A-Za-z0-9_-]{8,}/g;

/** Removes secrets from a URL or message: reset and unsubscribe tokens, query secrets, shareable-profile links. */
export function cleanUrl(value) {
  return typeof value === 'string' ? value.replace(SECRET_QUERY, '$1[removed]').replace(SHARE_PATH, '$1[removed]') : value;
}

/** Runs on every event before it leaves the server. Exported so it can be tested without Sentry. */
export function scrubEvent(event) {
  if (event.request) {
    delete event.request.cookies;
    delete event.request.data;
    delete event.request.headers;
    delete event.request.query_string;
    if (event.request.url) event.request.url = cleanUrl(event.request.url);
  }
  if (event.user) event.user = event.user.id ? { id: String(event.user.id) } : undefined;
  for (const crumb of event.breadcrumbs ?? []) {
    if (crumb.data?.url) crumb.data.url = cleanUrl(crumb.data.url);
    if (typeof crumb.message === 'string') crumb.message = cleanUrl(crumb.message);
  }
  if (event.message) event.message = cleanUrl(event.message);
  for (const value of event.exception?.values ?? []) if (value.value) value.value = cleanUrl(value.value);
  return event;
}

export const monitoringEnabled = () => Boolean(process.env.SENTRY_DSN);

export function initMonitoring() {
  if (!monitoringEnabled()) return false;
  Sentry.init({
    dsn: process.env.SENTRY_DSN,
    environment: process.env.SENTRY_ENVIRONMENT || process.env.VERCEL_ENV || process.env.NODE_ENV || 'development',
    release: process.env.SENTRY_RELEASE || process.env.VERCEL_GIT_COMMIT_SHA || undefined,
    sendDefaultPii: false,
    maxRequestBodySize: 'none',
    tracesSampleRate: Number(process.env.SENTRY_TRACES_SAMPLE_RATE) || 0, // errors only unless asked for more
    beforeSend: scrubEvent,
  });
  return true;
}

/** Sends an error that was caught on purpose (so nothing crashed) but that someone should look at. Never throws. */
export function reportError(error, context) {
  try {
    if (!monitoringEnabled()) return;
    Sentry.withScope((scope) => {
      if (context) scope.setContext('details', context);
      Sentry.captureException(error);
    });
  } catch { /* monitoring must never break a request */ }
}

/** Marks who was signed in, by id only. */
export function setMonitoringUser(id) {
  try { if (monitoringEnabled()) Sentry.setUser(id ? { id: String(id) } : null); } catch { /* ignore */ }
}

export const flushMonitoring = (ms = 2000) => (monitoringEnabled() ? Sentry.flush(ms).catch(() => false) : Promise.resolve(true));
export const attachExpressErrorHandler = (app) => { if (monitoringEnabled()) Sentry.setupExpressErrorHandler(app); };

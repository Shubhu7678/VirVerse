// Removes secrets from error reports before they leave the browser: reset tokens, query secrets,
// shareable-profile links, cookies, headers and personal details. Pure functions, so they are easy to test.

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

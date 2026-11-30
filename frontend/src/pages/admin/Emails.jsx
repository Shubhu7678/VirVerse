import { useState } from 'react'
import AdminTabs from './AdminTabs'
import { fetchEmails } from '../../api/admin'
import useAsync from '../../hooks/useAsync'
import { LoadingBlock, ErrorBlock, EmptyState } from '../../components/States'
import { ChevronLeft, ChevronRight } from 'lucide-react'

const PAGE_SIZE = 10
export const EMAIL_TYPE_LABEL = { 'signup-code': 'Sign-up code', 'password-reset': 'Forgot password', 'admin-reset': 'Admin reset', 'streak-reminder': 'Streak reminder', other: 'Other' }
const STATUS_DOT = { sent: 'bg-success', failed: 'bg-danger', skipped: 'bg-warn' }
const STATUS_LABEL = { sent: 'Sent', failed: 'Failed', skipped: 'Not set up' }
const mono = 'font-mono tabular-nums'
const panel = 'rounded-2xl border border-line bg-surface'
const pagerButton = 'inline-flex h-9 items-center gap-1 rounded-full border border-line bg-surface px-4 text-[13px] font-medium text-fg transition-colors hover:border-line-strong hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-line disabled:hover:bg-surface'
const FILTERS = [
  { value: '', label: 'All' },
  { value: 'sent', label: 'Sent' },
  { value: 'failed', label: 'Failed' },
]

export default function AdminEmails() {
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const { data, loading, error } = useAsync(() => fetchEmails({ status, page, limit: PAGE_SIZE }), `admin-emails-${status}-${page}`)
  const pages = data ? Math.max(Math.ceil(data.total / PAGE_SIZE), 1) : 1
  const today = data?.today
  const used = today ? Math.round((today.sent / today.limit) * 100) : 0

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <AdminTabs active="emails" />
      <header>
        <h2 className="text-2xl font-semibold tracking-tight text-fg sm:text-3xl">Emails</h2>
        <p className="mt-1 text-sm text-fg-muted">Every email VirVerse sends: sign-up codes and password resets.</p>
      </header>

      {today && (
        <section aria-label="Emails today" data-tour="email-today" className={`${panel} p-5`}>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs text-fg-subtle">Sent today</p>
              <p className={`mt-1.5 text-3xl font-semibold tracking-tighter text-fg ${mono}`}>{today.sent}<span className="ml-2 font-sans text-sm font-normal tracking-normal text-fg-subtle">of about {today.limit} a day</span></p>
            </div>
            <dl className="flex flex-wrap gap-x-6 gap-y-2">
              {Object.entries(today.byType).filter(([, n]) => n > 0).map(([type, n]) => (
                <div key={type}><dt className="text-xs text-fg-subtle">{EMAIL_TYPE_LABEL[type]}</dt><dd className={`text-sm font-medium text-fg ${mono}`}>{n}</dd></div>
              ))}
              <div><dt className="text-xs text-fg-subtle">Failed</dt><dd className={`text-sm font-medium ${mono} ${today.failed ? 'text-danger' : 'text-fg'}`}>{today.failed}</dd></div>
            </dl>
          </div>
          <div
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.min(used, 100)}
            aria-label="Share of the daily email limit used"
            className="mt-5 h-2 w-full overflow-hidden rounded-full bg-inset"
          >
            <div className={`h-full rounded-full ${used >= 80 ? 'bg-warn' : 'bg-fg'}`} style={{ width: `${Math.min(used, 100)}%` }} />
          </div>
          <p className="mt-2.5 text-xs text-fg-subtle">
            {used >= 80 ? 'Close to the daily limit. Emails may start failing until tomorrow.' : 'Gmail free accounts allow about 500 emails a day. The count resets at midnight.'}
            {today.skipped > 0 && ` ${today.skipped} not sent today because email is not set up.`}
          </p>
        </section>
      )}

      <div role="group" aria-label="Filter emails" className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.value}
            type="button"
            aria-pressed={status === f.value}
            onClick={() => { setStatus(f.value); setPage(1) }}
            className={`h-9 rounded-full border px-4 text-[13px] transition-colors ${status === f.value ? 'border-fg bg-fg font-medium text-bg' : 'border-line bg-surface text-fg-muted hover:border-line-strong hover:text-fg'}`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {loading && <LoadingBlock label="Loading emails…" />}
      {error && <ErrorBlock message={error} />}
      {data && data.emails.length === 0 && <EmptyState title="No emails yet" text="Emails appear here when someone signs up or resets a password." />}
      {data && data.emails.length > 0 && (
        <>
          <ol className={`overflow-hidden divide-y divide-line ${panel}`}>
            {data.emails.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3.5 transition-colors hover:bg-surface-2 sm:px-5">
                <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-line bg-inset px-2.5 py-1 text-xs font-medium text-fg-muted">
                  <span className={`size-1.5 rounded-full ${STATUS_DOT[e.status]}`} aria-hidden="true" />
                  {STATUS_LABEL[e.status]}
                </span>
                <div className="min-w-0 flex-1 basis-60">
                  <p className="truncate text-sm text-fg">{e.to}</p>
                  <p className="truncate text-xs text-fg-subtle">{EMAIL_TYPE_LABEL[e.type]}{e.error ? ` · ${e.error}` : ''}</p>
                </div>
                <time dateTime={e.createdAt} className={`shrink-0 text-xs text-fg-subtle ${mono}`}>{new Date(e.createdAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</time>
              </li>
            ))}
          </ol>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className={`text-xs text-fg-subtle ${mono}`}>{(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, data.total)} of {data.total}</span>
            <nav aria-label="Email pages" className="flex items-center gap-2">
              <button type="button" className={pagerButton} disabled={page <= 1} onClick={() => setPage(page - 1)}>
                <ChevronLeft className="-ml-1 size-3.5" aria-hidden="true" /> Newer
              </button>
              <span className={`min-w-16 text-center text-xs text-fg-subtle ${mono}`}>{page} / {pages}</span>
              <button type="button" className={pagerButton} disabled={page >= pages} onClick={() => setPage(page + 1)}>
                Older <ChevronRight className="-mr-1 size-3.5" aria-hidden="true" />
              </button>
            </nav>
          </div>
        </>
      )}
    </div>
  )
}

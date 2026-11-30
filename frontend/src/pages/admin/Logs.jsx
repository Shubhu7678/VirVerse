import { useState } from 'react'
import AdminTabs from './AdminTabs'
import { Link } from 'react-router-dom'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { fetchLogs } from '../../api/admin'
import useAsync from '../../hooks/useAsync'
import { LoadingBlock, ErrorBlock, EmptyState } from '../../components/States'

const PAGE_SIZE = 10
const FILTERS = [
  { value: '', label: 'All' },
  { value: 'student.signup', label: 'Sign-ups' },
  { value: 'student.login', label: 'Sign-ins' },
  { value: 'question.completed', label: 'Completed' },
  { value: 'access.updated', label: 'Access changes' },
  { value: 'password.reset', label: 'Passwords' },
  { value: 'student.updated', label: 'Edits' },
  { value: 'student.disabled', label: 'Disabled' },
  { value: 'student.deleted', label: 'Deleted' },
]
const TYPE_LABEL = { 'student.signup': 'Sign-up', 'student.login': 'Sign-in', 'access.updated': 'Access', 'question.completed': 'Solved', 'password.reset': 'Password', 'student.updated': 'Edit', 'student.disabled': 'Disabled', 'student.enabled': 'Enabled', 'student.deleted': 'Deleted', 'chat.deleted': 'Chat', 'chat.muted': 'Chat' }
// Dot colour per event type; anything not listed is neutral.
const TYPE_DOT = { 'access.updated': 'bg-warn', 'question.completed': 'bg-success', 'student.enabled': 'bg-success', 'student.disabled': 'bg-danger', 'student.deleted': 'bg-danger' }

const mono = 'font-mono tabular-nums'
const panel = 'rounded-2xl border border-line bg-surface'
const pagerButton = 'inline-flex h-9 items-center gap-1 rounded-full border border-line bg-surface px-4 text-[13px] font-medium text-fg transition-colors hover:border-line-strong hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-line disabled:hover:bg-surface'

function when(value) {
  const d = new Date(value)
  return d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
}

export default function AdminLogs() {
  const [type, setType] = useState('')
  const [page, setPage] = useState(1)
  const { data, loading, error } = useAsync(() => fetchLogs({ type, page, limit: PAGE_SIZE }), `admin-logs-${type}-${page}`)
  const pages = data ? Math.max(Math.ceil(data.total / PAGE_SIZE), 1) : 1

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <AdminTabs active="logs" />
      <header>
        <h2 className="text-2xl font-semibold tracking-tight text-fg sm:text-3xl">Activity log</h2>
        <p className="mt-1 text-sm text-fg-muted">Sign-ups, sign-ins, solved questions and access changes, newest first.</p>
      </header>

      <div role="group" aria-label="Filter log type" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">
        {FILTERS.map((f) => (
          <button
            key={f.value}
            type="button"
            aria-pressed={type === f.value}
            onClick={() => { setType(f.value); setPage(1) }}
            className={`h-9 shrink-0 rounded-full border px-4 text-[13px] transition-colors ${type === f.value ? 'border-fg bg-fg font-medium text-bg' : 'border-line bg-surface text-fg-muted hover:border-line-strong hover:text-fg'}`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {loading && <LoadingBlock label="Loading activity…" />}
      {error && <ErrorBlock message={error} />}
      {data && data.logs.length === 0 && <EmptyState title="Nothing logged yet" text="Sign-ups, sign-ins, solved questions and access changes will appear here." />}
      {data && data.logs.length > 0 && (
        <>
          <ol className={`overflow-hidden divide-y divide-line ${panel}`}>
            {data.logs.map((log) => (
              <li key={log.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3.5 transition-colors hover:bg-surface-2 sm:px-5">
                <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-line bg-inset px-2.5 py-1 text-xs font-medium text-fg-muted">
                  <span className={`size-1.5 rounded-full ${TYPE_DOT[log.type] || 'bg-line-strong'}`} aria-hidden="true" />
                  {TYPE_LABEL[log.type] || log.type}
                </span>
                <p className="min-w-0 flex-1 basis-64 text-sm text-fg">
                  {log.target ? <Link to={`/admin/students/${log.target}`} className="underline-offset-2 hover:underline">{log.message}</Link> : log.message}
                </p>
                <time dateTime={log.createdAt} className={`shrink-0 text-xs text-fg-subtle ${mono}`}>{when(log.createdAt)}</time>
              </li>
            ))}
          </ol>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className={`text-xs text-fg-subtle ${mono}`}>{(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, data.total)} of {data.total}</span>
            <nav aria-label="Log pages" className="flex items-center gap-2">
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

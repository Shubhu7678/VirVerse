import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { fetchSubmissionPage } from '../api/execute'
import useAsync from '../hooks/useAsync'
import { LoadingBlock, ErrorBlock, EmptyState } from '../components/States'
import { DifficultyBadge } from '../components/Badges'
import { submissionView } from '../utils/submissionView'
import ProgressTabs from '../components/ProgressTabs'

const PAGE_SIZE = 15
const mono = 'font-mono tabular-nums'
const pagerButton = 'inline-flex h-8 items-center gap-1 rounded-md border border-line bg-surface px-3 text-[13px] font-medium text-fg transition-colors hover:border-line-strong hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-line disabled:hover:bg-surface'

// Dot colour per verdict; anything unlisted is neutral.
const verdictDot = {
  Accepted: 'bg-success',
  Completed: 'bg-success',
  'Wrong Answer': 'bg-danger',
  'Runtime Error': 'bg-danger',
  'Compilation Error': 'bg-warn',
  'Time Limit Exceeded': 'bg-warn',
}

export default function Submissions() {
  const [page, setPage] = useState(1)
  const { data, loading, error } = useAsync(() => fetchSubmissionPage({ page, limit: PAGE_SIZE }), `submissions-page-${page}`)
  // Keep the previous page on screen (dimmed) while the next one loads.
  const [shown, setShown] = useState(null)
  if (data && data !== shown) setShown(data)

  const pages = shown ? Math.max(Math.ceil(shown.total / PAGE_SIZE), 1) : 1
  const from = shown?.submissions.length ? (page - 1) * PAGE_SIZE + 1 : 0
  const to = shown?.submissions.length ? from + shown.submissions.length - 1 : 0

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header>
        <h1 className="text-xl font-semibold tracking-tighter text-fg sm:text-2xl">Submissions</h1>
        <p className="mt-1 text-sm text-fg-muted">Your submitted solutions and their results.</p>
      </header>
      <ProgressTabs active="submissions" />
      {!shown && loading && <LoadingBlock />}
      {!shown && error && <ErrorBlock message={error} />}
      {shown && shown.total === 0 && (
        <EmptyState title="No submissions yet" text="Submit a solution or finish an HTML lesson and it will be listed here.">
          <Link to="/tasks" className="text-[13px] font-medium text-fg underline-offset-2 hover:underline">
            Browse topics
          </Link>
        </EmptyState>
      )}
      {shown && shown.total > 0 && (
        <>
          <ul className={`divide-y divide-line overflow-hidden rounded-md border border-line bg-surface transition-opacity ${loading ? 'opacity-60' : ''}`} aria-busy={loading || undefined}>
            {shown.submissions.map((s) => {
              const view = submissionView(s)
              return (
                <li key={s.id} className="flex flex-wrap items-center gap-x-4 gap-y-1.5 px-4 py-3 transition-colors hover:bg-surface-2 sm:px-5">
                  <Link to={view.to} className="min-w-40 flex-1 truncate text-sm font-medium text-fg hover:underline">
                    {view.title}
                  </Link>
                  {view.html
                    ? <span className="rounded-full border border-line px-2 py-px text-xs text-fg-muted">{view.label}</span>
                    : <DifficultyBadge level={view.difficulty} />}
                  <span className="inline-flex w-40 items-center gap-2 text-xs font-medium text-fg-muted">
                    <span className={`size-1.5 shrink-0 rounded-full ${verdictDot[s.status] || 'bg-line-strong'}`} aria-hidden="true" />
                    {s.status}
                  </span>
                  {!view.html && <span className={`w-20 text-xs text-fg-subtle ${mono}`}>{s.passedCount}/{s.totalCount} tests</span>}
                  <time className={`text-xs text-fg-subtle ${mono}`} dateTime={s.createdAt}>
                    {new Date(s.createdAt).toLocaleString()}
                  </time>
                </li>
              )
            })}
          </ul>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className={`text-xs text-fg-subtle ${mono}`}>{from}–{to} of {shown.total}</span>
            <nav aria-label="Submission pages" className="flex items-center gap-2">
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

import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Circle, CircleCheck, CircleDot, Search } from 'lucide-react'
import { DifficultyBadge } from './Badges'
import { EmptyState } from './States'
import Select from './ui/Select'
import Button from './Button'
import { taskPath } from '../utils/languageRoutes'

const mono = 'font-mono tabular-nums'
const panel = 'rounded-md border border-line bg-surface'
const pagerButton = 'inline-flex h-8 items-center gap-1 rounded-md border border-line bg-surface px-3 text-[13px] font-medium text-fg transition-colors hover:border-line-strong hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-line disabled:hover:bg-surface'

const rank = { Easy: 1, Medium: 2, Hard: 3 }

const sorters = {
  order: (a, b) => a.order - b.order,
  'order-desc': (a, b) => b.order - a.order,
  difficulty: (a, b) => rank[a.difficulty] - rank[b.difficulty] || a.order - b.order,
  title: (a, b) => a.title.localeCompare(b.title),
}

const statusMeta = {
  completed: { Glyph: CircleCheck, color: 'text-success', label: 'Completed', action: 'Review' },
  attempted: { Glyph: CircleDot, color: 'text-warn', label: 'Attempted, not accepted yet', action: 'Continue' },
  todo: { Glyph: Circle, color: 'text-fg-subtle', label: 'Not attempted', action: 'Solve' },
}

export function StatusIcon({ status }) {
  const { Glyph, color, label } = statusMeta[status] || statusMeta.todo
  return <Glyph className={`size-4 shrink-0 ${color}`} strokeWidth={1.75} role="img" aria-label={label} />
}

/**
 * Searchable, filterable question list.
 * `fixedStatus` hides the status filter for pages that already scope by status (Completed).
 * `remote` ({ total, loading, onQuery }) switches to server-driven mode: `tasks` is then just the
 * current page, and every filter / sort / page change is reported through `onQuery` instead of being
 * applied here.
 */
export default function QuestionList({
  tasks, topicNames, showTopic = false, fixedStatus = null, hideStatusFilter = false,
  hideSort = false, hideSummary = false, pageSize = 12, featuredSlug = null, emptyState, language = 'c', remote = null,
}) {
  const [search, setSearch] = useState('')
  const [difficulty, setDifficulty] = useState('all')
  const [status, setStatus] = useState('all')
  const [sort, setSort] = useState('order')
  const [topic, setTopic] = useState('all')
  const [page, setPage] = useState(1)
  // Typing is debounced in remote mode so each keystroke does not become a request.
  const [debouncedSearch, setDebouncedSearch] = useState('')
  useEffect(() => {
    if (!remote) return undefined
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 300)
    return () => clearTimeout(timer)
  }, [search, remote])

  const onQuery = remote?.onQuery
  useEffect(() => {
    onQuery?.({ page, search: debouncedSearch, difficulty: difficulty === 'all' ? '' : difficulty, status: status === 'all' ? '' : status, topic: topic === 'all' ? '' : topic, sort })
  }, [onQuery, page, debouncedSearch, difficulty, status, topic, sort])

  const filtersActive = search || difficulty !== 'all' || status !== 'all' || sort !== 'order' || topic !== 'all'
  const clear = () => {
    setSearch('')
    setDifficulty('all')
    setStatus('all')
    setSort('order')
    setTopic('all')
    setPage(1)
  }
  const onFilter = (setter) => (e) => {
    setter(e.target.value)
    setPage(1)
  }

  const visible = useMemo(() => {
    if (remote) return tasks
    const q = search.trim().toLowerCase()
    return tasks
      .filter(
        (t) =>
          (!q || t.title.toLowerCase().includes(q)) &&
          (difficulty === 'all' || t.difficulty === difficulty) &&
          (status === 'all' || t.status === status) &&
          (topic === 'all' || t.category === topic),
      )
      .sort(sorters[sort])
  }, [tasks, remote, search, difficulty, status, sort, topic])

  const completedCount = tasks.filter((t) => t.status === 'completed').length
  const totalCount = remote ? remote.total : visible.length
  const pageCount = Math.ceil(totalCount / pageSize)
  const currentPage = Math.min(page, Math.max(1, pageCount))
  const pageTasks = remote ? visible : visible.slice((currentPage - 1) * pageSize, currentPage * pageSize)
  const firstVisible = totalCount ? (currentPage - 1) * pageSize + 1 : 0
  const lastVisible = Math.min(currentPage * pageSize, totalCount)
  const pageNumbers = Array.from(
    { length: Math.min(5, pageCount) },
    (_, index) => Math.max(1, Math.min(currentPage - 2, pageCount - 4)) + index,
  )

  if (remote ? remote.total === 0 && !filtersActive && !remote.loading : tasks.length === 0) return emptyState

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <div className="relative min-w-0 flex-1 basis-56">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-subtle" aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={onFilter(setSearch)}
            placeholder="Search questions"
            aria-label="Search questions"
            className="h-8 w-full rounded-md border border-line bg-surface pr-3 pl-9 text-[13px] text-fg outline-none transition-colors placeholder:text-fg-subtle hover:border-line-strong focus-visible:border-fg"
          />
        </div>
        {showTopic && (
          <Select label="Filter by topic" value={topic} onChange={onFilter(setTopic)} className="w-full sm:w-40">
            <option value="all">All topics</option>
            {Object.entries(topicNames).map(([slug, name]) => (
              <option key={slug} value={slug}>{name}</option>
            ))}
          </Select>
        )}
        <Select label="Filter by difficulty" value={difficulty} onChange={onFilter(setDifficulty)} className="w-full sm:w-40">
          <option value="all">All difficulties</option>
          <option>Easy</option>
          <option>Medium</option>
          <option>Hard</option>
        </Select>
        {!hideStatusFilter && !fixedStatus && (
          <Select label="Filter by status" value={status} onChange={onFilter(setStatus)} className="w-full sm:w-40">
            <option value="all">All statuses</option>
            <option value="completed">Completed</option>
            <option value="attempted">Attempted</option>
            <option value="todo">Not attempted</option>
          </Select>
        )}
        {!hideSort && (
          <Select label="Sort questions" value={sort} onChange={onFilter(setSort)} className="w-full sm:w-40">
            <option value="order">Question order</option>
            <option value="order-desc">Reverse order</option>
            <option value="difficulty">Difficulty</option>
            <option value="title">Title A–Z</option>
          </Select>
        )}
      </div>

      {!hideSummary && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-fg-subtle">
          <p aria-live="polite" className={mono}>
            {remote
              ? `${remote.completed} of ${remote.overall} completed · showing ${firstVisible}–${lastVisible} of ${totalCount}`
              : `${completedCount} of ${tasks.length} completed · showing ${firstVisible}–${lastVisible} of ${visible.length}`}
          </p>
          {filtersActive && (
            <button onClick={clear} className="text-fg-muted underline-offset-2 hover:text-fg hover:underline">
              Clear filters
            </button>
          )}
        </div>
      )}

      {totalCount === 0 && !(remote?.loading) ? (
        <EmptyState title="No questions match your filters" text="Try a different search or clear the filters.">
          <Button variant="secondary" fullWidth={false} onClick={clear}>Clear filters</Button>
        </EmptyState>
      ) : (
        <ul className={`divide-y divide-line overflow-hidden transition-opacity ${panel} ${remote?.loading ? 'opacity-60' : ''}`} aria-busy={remote?.loading || undefined}>
          {pageTasks.map((t) => {
            const meta = statusMeta[t.status] || statusMeta.todo
            const isNext = t.slug === featuredSlug && t.status !== 'completed'
            return (
              <li
                key={t.id}
                className={`flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 transition-colors hover:bg-surface-2 sm:px-5 ${isNext ? 'bg-surface-2' : ''}`}
              >
                <StatusIcon status={t.status} />
                <span className={`w-6 shrink-0 text-xs text-fg-subtle ${mono}`}>{String(t.questionOrder).padStart(2, '0')}</span>
                <div className="min-w-0 flex-1 basis-56">
                  <Link to={taskPath(language, t.slug)} className="block truncate text-sm font-medium text-fg hover:underline">
                    {t.title}
                  </Link>
                  {(showTopic || t.description) && (
                    <p className="truncate text-xs text-fg-subtle">
                      {showTopic && topicNames[t.category]}
                      {showTopic && t.description && ' · '}
                      {t.description}
                    </p>
                  )}
                </div>
                {isNext && <span className="rounded-full bg-fg px-1.5 py-px text-[11px] font-medium text-bg">Up next</span>}
                <DifficultyBadge level={t.difficulty} />
                <Link
                  to={taskPath(language, t.slug)}
                  className="inline-flex h-7 w-20 items-center justify-center rounded-md border border-line text-xs font-medium text-fg transition-colors hover:border-line-strong hover:bg-surface"
                  aria-label={`${meta.action} ${t.title}`}
                >
                  {meta.action}
                </Link>
              </li>
            )
          })}
        </ul>
      )}

      {pageCount > 1 && (
        <nav className="flex flex-wrap items-center justify-between gap-3" aria-label="Question pages">
          <p className={`text-xs text-fg-subtle ${mono}`}>{currentPage} / {pageCount}</p>
          <div className="flex items-center gap-1">
            <button type="button" className={`${pagerButton} mr-1`} onClick={() => setPage((c) => Math.max(1, c - 1))} disabled={currentPage === 1}>
              <ChevronLeft className="-ml-1 size-3.5" aria-hidden="true" /> Previous
            </button>
            {pageNumbers.map((pageNumber) => (
              <button
                key={pageNumber}
                type="button"
                onClick={() => setPage(pageNumber)}
                aria-label={`Go to page ${pageNumber}`}
                aria-current={currentPage === pageNumber ? 'page' : undefined}
                className={`size-8 rounded-md text-[13px] transition-colors ${mono} ${
                  currentPage === pageNumber ? 'bg-fg font-medium text-bg' : 'text-fg-muted hover:bg-surface-2 hover:text-fg'
                }`}
              >
                {pageNumber}
              </button>
            ))}
            <button type="button" className={`${pagerButton} ml-1`} onClick={() => setPage((c) => Math.min(pageCount, c + 1))} disabled={currentPage === pageCount}>
              Next <ChevronRight className="-mr-1 size-3.5" aria-hidden="true" />
            </button>
          </div>
        </nav>
      )}
    </div>
  )
}

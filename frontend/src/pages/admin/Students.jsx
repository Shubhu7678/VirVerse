import PlanBadge from '../../components/PlanBadge'
import { useState } from 'react'
import AdminTabs from './AdminTabs'
import { Link } from 'react-router-dom'
import { ChevronDown, ChevronLeft, ChevronRight, Search } from 'lucide-react'
import { fetchAdminStats, fetchStudents } from '../../api/admin'
import useAsync from '../../hooks/useAsync'
import { LoadingBlock, ErrorBlock, EmptyState } from '../../components/States'
import Avatar from '../../components/ui/Avatar'
import { isOnline, timeAgo } from '../../utils/timeAgo'

export const LANGUAGE_LABELS = { c: 'C', javascript: 'JavaScript', python: 'Python' }
const FILTERS = [
  { value: '', label: 'All' },
  { value: 'locked', label: 'Free only' },
  { value: 'unlocked', label: 'Unlocked' },
]
const PAGE_SIZE = 10

const mono = 'font-mono tabular-nums'
const panel = 'rounded-2xl border border-line bg-surface'
const control = 'h-9 appearance-none rounded-full border border-line bg-surface pr-8 pl-4 text-[13px] text-fg outline-none transition-colors hover:border-line-strong focus-visible:border-fg'
const pagerButton = 'inline-flex h-9 items-center gap-1 rounded-full border border-line bg-surface px-4 text-[13px] font-medium text-fg transition-colors hover:border-line-strong hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-line disabled:hover:bg-surface'

export function LanguageChips({ unlocked, pro = [] }) {
  return (
    <span className="flex flex-wrap gap-1.5">
      {Object.entries(LANGUAGE_LABELS).map(([key, label]) => {
        const on = unlocked.includes(key)
        const isPro = !on && pro.includes(key)
        return (
          <span key={key} title={on ? 'Full access' : isPro ? 'Pro: first 50 questions' : 'Free: 10 questions'} className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-px text-xs ${on || isPro ? 'border-line-strong text-fg' : 'border-line text-fg-subtle'}`}>
            <span className={`size-1.5 rounded-full ${on ? 'bg-success' : isPro ? 'bg-fg-muted' : 'bg-line-strong'}`} aria-hidden="true" />
            {label}{isPro && ' · 50'}
          </span>
        )
      })}
    </span>
  )
}

function Select({ label, value, onChange, children }) {
  return (
    <div className="relative">
      <select aria-label={label} value={value} onChange={onChange} className={control}>{children}</select>
      <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 size-3.5 -translate-y-1/2 text-fg-subtle" aria-hidden="true" />
    </div>
  )
}

function Summary({ label, value, hint, to }) {
  const body = (
    <>
      <p className="text-xs text-fg-subtle">{label}</p>
      <p className={`mt-1.5 text-2xl font-semibold tracking-tighter text-fg ${mono}`}>{value}</p>
      <p className="mt-0.5 min-h-4 text-xs text-fg-subtle">{hint}</p>
    </>
  )
  const cls = `${panel} px-5 py-4`
  return to
    ? <Link to={to} className={`${cls} transition-colors hover:border-line-strong hover:bg-surface-2`}>{body}</Link>
    : <div className={cls}>{body}</div>
}

export default function AdminStudents() {
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [access, setAccess] = useState('')
  const [sort, setSort] = useState('active')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const stats = useAsync(fetchAdminStats, 'admin-stats')
  const { data, loading, error } = useAsync(
    () => fetchStudents({ search: query, access, status, sort, page, limit: PAGE_SIZE }),
    `admin-students-${query}-${access}-${status}-${sort}-${page}`,
  )

  const submit = (e) => {
    e.preventDefault()
    setPage(1)
    setQuery(search.trim())
  }
  const pages = data ? Math.max(Math.ceil(data.total / PAGE_SIZE), 1) : 1

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <AdminTabs active="students" />
      <header>
        <h2 className="text-2xl font-semibold tracking-tight text-fg sm:text-3xl">Students</h2>
        <p className="mt-1 text-sm text-fg-muted">Every learner can open the first 10 questions of each language. Unlock a language here to give a student the rest.</p>
      </header>

      {stats.data && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Summary label="Students" value={stats.data.students} />
          <Summary label="With extra access" value={stats.data.unlocked} />
          <Summary label="Free only" value={stats.data.locked} />
          <Summary label="Emails sent today" value={stats.data.emails.sent} hint={stats.data.emails.failed ? `${stats.data.emails.failed} failed · see details` : `of about ${stats.data.emails.limit} a day`} to="/admin/emails" />
        </div>
      )}

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <form onSubmit={submit} className="relative flex-1 lg:max-w-sm" role="search">
          <label className="sr-only" htmlFor="student-search">Search students</label>
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-fg-subtle" aria-hidden="true" />
          <input
            id="student-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or email"
            className="h-9 w-full rounded-full border border-line bg-surface pl-9 pr-4 text-[13px] text-fg outline-none transition-colors placeholder:text-fg-subtle hover:border-line-strong focus-visible:border-fg"
          />
        </form>
        <div className="flex flex-wrap items-center gap-2">
          <Select label="Sort" value={sort} onChange={(e) => { setSort(e.target.value); setPage(1) }}>
            <option value="active">Sort: Last active</option>
            <option value="new">Sort: Newest</option>
          </Select>
          <Select label="Status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1) }}>
            <option value="">Status: All</option>
            <option value="active">Status: Active</option>
            <option value="disabled">Status: Disabled</option>
          </Select>
          <div className="flex items-center gap-1.5" role="group" aria-label="Filter by access">
            {FILTERS.map((f) => (
              <button
                key={f.value}
                type="button"
                aria-pressed={access === f.value}
                onClick={() => { setAccess(f.value); setPage(1) }}
                className={`h-9 rounded-full border px-3.5 text-[13px] transition-colors ${access === f.value ? 'border-fg bg-fg font-medium text-bg' : 'border-line bg-surface text-fg-muted hover:border-line-strong hover:text-fg'}`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {loading && <LoadingBlock label="Loading students…" />}
      {error && <ErrorBlock message={error} />}
      {data && data.students.length === 0 && (
        <EmptyState title="No students found" text={query || access ? 'Try a different search or filter.' : 'Students appear here after they sign up.'} />
      )}
      {data && data.students.length > 0 && (
        <>
          <ul className={`overflow-hidden divide-y divide-line ${panel}`}>
            {data.students.map((s) => {
              const solved = s.solved.c + s.solved.javascript + s.solved.python
              const online = isOnline(s.lastActiveAt)
              return (
                <li key={s.id}>
                  <Link to={`/admin/students/${s.id}`} className="group flex flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3.5 transition-colors hover:bg-surface-2 sm:px-5">
                    <div className="flex min-w-0 flex-1 basis-56 items-center gap-3">
                      <span className="relative">
                        <Avatar name={s.name} src={s.avatarUrl} className="size-10 text-xs" />
                        <span className={`absolute -right-0.5 -bottom-0.5 size-2.5 rounded-full border-2 border-surface group-hover:border-surface-2 ${online ? 'bg-success' : 'bg-line-strong'}`} aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="flex items-center gap-2 truncate text-sm font-medium text-fg">
                          {s.name}
                          <PlanBadge tier={s.tier} />
                          {s.disabled && <span className="rounded-full border border-danger/40 bg-danger-soft px-1.5 py-px text-[11px] font-medium text-danger">Disabled</span>}
                        </p>
                        <p className="truncate text-xs text-fg-subtle">{s.email}</p>
                      </div>
                    </div>
                    <LanguageChips unlocked={s.unlockedLanguages} pro={s.proLanguages} />
                    <p className={`w-20 text-right text-[13px] text-fg-muted ${mono}`}>{solved} <span className="font-sans text-xs text-fg-subtle">solved</span></p>
                    <p className="w-24 text-right text-xs text-fg-subtle" title={s.lastActiveAt ? new Date(s.lastActiveAt).toLocaleString() : 'Has not been active yet'}>
                      {online ? 'Online' : timeAgo(s.lastActiveAt)}
                    </p>
                    <ChevronRight className="size-4 text-fg-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-fg" aria-hidden="true" />
                  </Link>
                </li>
              )
            })}
          </ul>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className={`text-xs text-fg-subtle ${mono}`}>{data.total} student{data.total === 1 ? '' : 's'}</span>
            <nav aria-label="Student pages" className="flex items-center gap-2">
              <button type="button" className={pagerButton} disabled={page <= 1} onClick={() => setPage(page - 1)}>
                <ChevronLeft className="-ml-1 size-3.5" aria-hidden="true" /> Previous
              </button>
              <span className={`min-w-16 text-center text-xs text-fg-subtle ${mono}`}>{page} / {pages}</span>
              <button type="button" className={pagerButton} disabled={page >= pages} onClick={() => setPage(page + 1)}>
                Next <ChevronRight className="-mr-1 size-3.5" aria-hidden="true" />
              </button>
            </nav>
          </div>
        </>
      )}
    </div>
  )
}

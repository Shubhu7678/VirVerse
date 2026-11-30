import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import Avatar from '../../components/ui/Avatar'
import { Link, useParams } from 'react-router-dom'
import { fetchStudent, fetchStudentSubmissions, setStudentAccess } from '../../api/admin'
import { getErrorMessage } from '../../api/client'
import { useToast } from '../../components/ui/Toast'
import useAsync from '../../hooks/useAsync'
import { LoadingBlock, ErrorBlock } from '../../components/States'
import Icon, { icons } from '../../components/Icon'
import ProgressBar from '../../components/ProgressBar'
import { DifficultyBadge } from '../../components/Badges'
import { LANGUAGE_LABELS } from './Students'
import AccountCard from './AccountCard'
import { isOnline, timeAgo } from '../../utils/timeAgo'

const verdictDot = {
  Accepted: 'bg-success',
  Completed: 'bg-success',
  'Wrong Answer': 'bg-danger',
  'Runtime Error': 'bg-danger',
  'Compilation Error': 'bg-warn',
  'Time Limit Exceeded': 'bg-warn',
}

const PAGE_SIZE = 8
const pagerButton = 'inline-flex h-9 items-center gap-1 rounded-full border border-line bg-surface px-4 text-[13px] font-medium text-fg transition-colors hover:border-line-strong hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-line disabled:hover:bg-surface'

const categoryName = (slug) => slug.replace(/^(js|python)-/, '').replaceAll('-', ' ')

function Toggle({ on, busy, label, onChange }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={busy}
      onClick={() => onChange(!on)}
      className={`relative h-6 w-11 shrink-0 rounded-full border transition-colors disabled:opacity-60 ${on ? 'border-fg bg-fg' : 'border-line-strong bg-surface-2'}`}
    >
      <span className={`absolute top-0.5 left-0.5 size-4.5 rounded-full transition-transform ${on ? 'translate-x-5 bg-bg' : 'bg-fg-subtle'}`} />
    </button>
  )
}

function RecentSubmissions({ id }) {
  const [page, setPage] = useState(1)
  const { data, loading, error } = useAsync(() => fetchStudentSubmissions(id, { page, limit: PAGE_SIZE }), `admin-student-${id}-submissions-${page}`)
  const pages = data ? Math.max(Math.ceil(data.total / PAGE_SIZE), 1) : 1

  return (
    <section aria-labelledby="recent-heading" className="space-y-3">
      <h3 id="recent-heading" className="text-base font-semibold text-fg">Submissions</h3>
      {loading && !data && <LoadingBlock label="Loading submissions…" />}
      {error && <ErrorBlock message={error} />}
      {data && data.total === 0 && (
        <div className="rounded-2xl border border-dashed border-line-strong p-8 text-center">
          <p className="font-medium text-fg">No submissions yet</p>
          <p className="mt-1 text-sm text-fg-muted">Their attempts will show up here as soon as they submit code.</p>
        </div>
      )}
      {data && data.total > 0 && (
        <>
          <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
            {data.submissions.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3.5 transition-colors hover:bg-surface-2 sm:px-5">
                <span className="min-w-0 flex-1 basis-48 truncate text-sm font-medium text-fg">{s.task.title}</span>
                <span className="text-xs text-fg-subtle">{LANGUAGE_LABELS[s.task.language ?? 'c']}</span>
                <DifficultyBadge level={s.task.difficulty} />
                <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-inset px-2.5 py-1 text-xs font-medium text-fg-muted"><span className={`size-1.5 shrink-0 rounded-full ${verdictDot[s.status] || 'bg-line-strong'}`} aria-hidden="true" />{s.status}</span>
                <time dateTime={s.createdAt} className="font-mono text-xs tabular-nums text-fg-subtle">{new Date(s.createdAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</time>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="font-mono text-xs tabular-nums text-fg-subtle">{(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, data.total)} of {data.total}</span>
            <nav aria-label="Submission pages" className="flex items-center gap-2">
              <button type="button" className={pagerButton} disabled={page <= 1} onClick={() => setPage(page - 1)}>
                <ChevronLeft className="-ml-1 size-3.5" aria-hidden="true" /> Newer
              </button>
              <span className="min-w-16 text-center font-mono text-xs tabular-nums text-fg-subtle">{page} / {pages}</span>
              <button type="button" className={pagerButton} disabled={page >= pages} onClick={() => setPage(page + 1)}>
                Older <ChevronRight className="-mr-1 size-3.5" aria-hidden="true" />
              </button>
            </nav>
          </div>
        </>
      )}
    </section>
  )
}

export default function AdminStudentDetail() {
  const { id } = useParams()
  const toast = useToast()
  const { data, loading, error } = useAsync(() => fetchStudent(id), `admin-student-${id}`)
  const [unlocked, setUnlocked] = useState(null)
  const [busy, setBusy] = useState(null)
  const [saveError, setSaveError] = useState('')
  const [edits, setEdits] = useState({})

  if (loading) return <LoadingBlock label="Loading student…" />
  if (error) return <ErrorBlock message={error} />

  const current = unlocked ?? data.student.unlockedLanguages
  const change = async (language, on) => {
    const next = on ? [...current, language] : current.filter((l) => l !== language)
    setBusy(language)
    setSaveError('')
    try {
      const res = await setStudentAccess(id, next)
      setUnlocked(res.unlockedLanguages)
      toast.success(`${LANGUAGE_LABELS[language]} ${on ? 'unlocked' : 'locked'} for ${data.student.name}`)
    } catch (err) {
      setSaveError(getErrorMessage(err, 'Could not save access'))
    } finally {
      setBusy(null)
    }
  }

  const student = { ...data.student, ...edits }
  const { languages } = data
  const totalSolved = languages.reduce((n, l) => n + l.solved, 0)
  const facts = [
    ['Last active', isOnline(student.lastActiveAt) ? 'Online now' : timeAgo(student.lastActiveAt)],
    ['Joined', new Date(student.createdAt).toLocaleDateString(undefined, { dateStyle: 'medium' })],
    ['Level', student.level],
    ['Points', student.points],
    ['Solved', totalSolved],
  ]

  return (
    <div className="mx-auto max-w-5xl space-y-7">
      <Link to="/admin" className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-surface px-4 text-[13px] font-medium text-fg-muted transition-colors hover:border-line-strong hover:text-fg">
        <Icon d={icons.back} className="size-4" /> All students
      </Link>

      <header className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-4">
          <Avatar name={student.name} src={student.avatarUrl} className="size-16 text-xl" />
          <div className="min-w-0">
            <h2 className="truncate text-2xl font-semibold tracking-tight text-fg sm:text-3xl">{student.name}</h2>
            <p className="truncate text-sm text-fg-muted">{student.email}</p>
          </div>
        </div>
        <dl className="grid shrink-0 grid-cols-3 gap-px overflow-hidden rounded-2xl border border-line bg-line sm:flex sm:gap-0 sm:divide-x sm:divide-line sm:bg-surface">
          {facts.map(([label, value]) => (
            <div key={label} className="bg-surface px-4 py-2.5">
              <dt className="text-xs text-fg-subtle">{label}</dt>
              <dd className="font-mono text-sm font-medium tabular-nums text-fg">{value}</dd>
            </div>
          ))}
        </dl>
      </header>

      {student.disabled && <p role="status" className="rounded-2xl border border-danger/40 bg-danger-soft px-4 py-3 text-sm text-danger">This account is disabled. The student cannot sign in.</p>}

      <section aria-labelledby="languages-heading" className="space-y-3">
        <div>
          <h3 id="languages-heading" className="text-base font-semibold text-fg">Access and progress</h3>
          <p className="text-[13px] text-fg-subtle">Every language starts with 10 free questions. Switch a language on to unlock all of its topics for this student.</p>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {languages.map((l) => {
            const on = current.includes(l.language)
            const percent = l.total ? Math.round((l.solved / l.total) * 100) : 0
            const name = LANGUAGE_LABELS[l.language]
            return (
              <article key={l.language} className={`flex flex-col rounded-2xl border bg-surface p-5 ${on ? 'border-success/50' : 'border-line'}`}>
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-medium text-fg">{name}</h4>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-inset px-2.5 py-1 text-xs font-medium text-fg-muted">
                    <span className={`size-1.5 rounded-full ${on ? 'bg-success' : 'bg-line-strong'}`} aria-hidden="true" />
                    {on ? 'Unlocked' : 'Free tier'}
                  </span>
                </div>

                <p className="mt-5 font-mono text-3xl font-semibold tabular-nums tracking-tighter text-fg">
                  {l.solved}<span className="ml-1.5 font-sans text-sm font-normal tracking-normal text-fg-subtle"> of {on ? l.total : 10} solved</span>
                </p>
                <div className="mt-3">
                  <ProgressBar percent={on ? percent : Math.min(l.solved * 10, 100)} label={`${name} progress`} />
                </div>

                <div className="mt-6 flex items-center justify-between gap-3 border-t border-line pt-4">
                  <div>
                    <p className="text-sm font-medium text-fg">Full access</p>
                    <p className="text-xs text-fg-subtle">{on ? `All ${l.total} questions open` : `Unlock ${Math.max(l.total - 10, 0)} more`}</p>
                  </div>
                  <Toggle on={on} busy={busy === l.language} label={`${name} full access`} onChange={(v) => change(l.language, v)} />
                </div>
              </article>
            )
          })}
        </div>
        {saveError && <p role="alert" className="text-sm text-danger">{saveError}</p>}
      </section>

      <AccountCard key={student.id} student={student} onChange={(patch) => setEdits((e) => ({ ...e, ...patch }))} />

      {languages.some((l) => l.solved > 0) && (
        <section aria-labelledby="topics-heading" className="space-y-3">
          <h3 id="topics-heading" className="text-base font-semibold text-fg">Solved by topic</h3>
          <div className="grid gap-4 md:grid-cols-3">
            {languages.filter((l) => l.solved > 0).map((l) => (
              <div key={l.language} className="rounded-2xl border border-line bg-surface">
                <p className="border-b border-line px-4 py-3 text-sm font-medium text-fg">{LANGUAGE_LABELS[l.language]}</p>
                <ul className="divide-y divide-line">
                  {l.categories.filter((c) => c.solved > 0).map((c) => (
                    <li key={c.category} className="flex items-center justify-between px-4 py-3 text-sm">
                      <span className="capitalize text-fg-muted">{categoryName(c.category)}</span>
                      <span className="font-mono tabular-nums text-fg">{c.solved} / {c.total}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      )}

      <RecentSubmissions key={student.id} id={id} />
    </div>
  )
}

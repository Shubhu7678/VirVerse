import { useState } from 'react'
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { fetchLeaderboard } from '../api/leaderboard'
import useAsync from '../hooks/useAsync'
import { ErrorBlock, EmptyState } from '../components/States'
import Avatar from '../components/ui/Avatar'

const PAGE_SIZE = 10

const levelProgress = (points) => points % 100

// Vercel-style surface: 1px hairline border, 6px radius, no shadow, monochrome.
const panel = 'rounded-md border border-line bg-surface'
const mono = 'font-mono tabular-nums'
const pagerButton = 'inline-flex h-8 items-center gap-1 rounded-md border border-line bg-surface px-3 text-[13px] font-medium text-fg transition-colors hover:border-line-strong hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-line disabled:hover:bg-surface'

function ProgressLine({ percent, label }) {
  return (
    <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-label={label} className="h-1 w-full overflow-hidden rounded-full bg-inset">
      <div className="h-full rounded-full bg-fg" style={{ width: `${percent}%` }} />
    </div>
  )
}

function Badge({ children }) {
  return <span className={`inline-flex items-center rounded-full border border-line px-2 py-px text-xs text-fg-muted ${mono}`}>{children}</span>
}

function YouTag() {
  return <span className="ml-2 rounded-full bg-fg px-1.5 py-px text-[11px] font-medium text-bg">You</span>
}

// Top three as one bordered strip with hairline dividers; first place is shown first on mobile.
function Podium({ entries }) {
  const byPlace = [...entries].sort((a, b) => a.rank - b.rank)
  return (
    <ol aria-label="Top three" className={`grid overflow-hidden ${panel} max-sm:divide-y sm:divide-x divide-line ${byPlace.length === 3 ? 'sm:grid-cols-3' : byPlace.length === 2 ? 'sm:grid-cols-2' : ''}`}>
      {byPlace.map((e) => (
        <li key={e.id} aria-label={`Place ${e.rank}`} className={`flex flex-col gap-4 p-5 ${e.you ? 'bg-surface-2' : ''}`}>
          <div className="flex items-center justify-between">
            <span className={`text-xs text-fg-subtle ${mono}`}>#{e.rank}</span>
            <Badge>Lv {e.level}</Badge>
          </div>
          <div className="flex items-center gap-3">
            <Avatar name={e.name} className="size-10 text-sm" />
            <p className="min-w-0 truncate text-sm font-medium text-fg">
              {e.name}
              {e.you && <YouTag />}
            </p>
          </div>
          <p className={`text-3xl font-semibold tracking-tighter text-fg ${mono}`}>
            {e.points}
            <span className="ml-1.5 font-sans text-xs font-normal tracking-normal text-fg-subtle">pts</span>
          </p>
        </li>
      ))}
    </ol>
  )
}

function StudentsTable({ data, level, onLevelChange, page, onPage }) {
  const pages = Math.max(Math.ceil(data.total / PAGE_SIZE), 1)
  const from = data.entries.length ? data.entries[0].rank : 0
  const to = data.entries.length ? data.entries[data.entries.length - 1].rank : 0

  return (
    <section aria-label="All students" className={`overflow-hidden ${panel}`}>
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5">
        <div className="flex items-center gap-2.5">
          <h2 className="text-sm font-medium text-fg">All students</h2>
          <Badge>{data.overall}</Badge>
        </div>
        <div className="relative">
          <select
            aria-label="Filter by level"
            value={level}
            onChange={(e) => onLevelChange(e.target.value)}
            className="h-8 appearance-none rounded-md border border-line bg-surface pr-8 pl-3 text-[13px] text-fg outline-none transition-colors hover:border-line-strong focus-visible:border-fg"
          >
            <option value="">All levels</option>
            {data.levels.map((value) => <option key={value} value={value}>Level {value}</option>)}
          </select>
          <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 size-3.5 -translate-y-1/2 text-fg-subtle" aria-hidden="true" />
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[420px] text-left">
          <caption className="sr-only">Students ranked by points</caption>
          <thead>
            <tr className="border-y border-line bg-surface-2 text-xs text-fg-subtle">
              <th scope="col" className="w-16 py-2 text-center font-medium">Rank</th>
              <th scope="col" className="px-2 py-2 font-medium">Student</th>
              <th scope="col" className="hidden w-24 px-2 py-2 font-medium sm:table-cell">Level</th>
              {data.showSolved && <th scope="col" className="w-20 px-2 py-2 text-right font-medium">Solved</th>}
              <th scope="col" className="hidden w-56 px-2 py-2 font-medium md:table-cell">Level progress</th>
              <th scope="col" className="w-20 py-2 pr-5 text-right font-medium">Points</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {data.entries.map((e) => {
              const percent = levelProgress(e.points)
              return (
                <tr key={e.id} aria-current={e.you ? 'true' : undefined} className={`transition-colors hover:bg-surface-2 ${e.you ? 'bg-surface-2' : ''}`}>
                  <td className={`w-16 py-3 text-center text-[13px] ${e.rank <= 3 ? 'font-semibold text-fg' : 'text-fg-subtle'} ${mono}`}>{e.rank}</td>
                  <td className="px-2 py-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <Avatar name={e.name} />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-fg">
                          {e.name}
                          {e.you && <YouTag />}
                        </p>
                        <p className="text-xs text-fg-subtle sm:hidden">Level {e.level}</p>
                      </div>
                    </div>
                  </td>
                  <td className="hidden px-2 py-3 sm:table-cell"><Badge>Lv {e.level}</Badge></td>
                  {data.showSolved && <td className={`px-2 py-3 text-right text-[13px] text-fg-muted ${mono}`}>{e.solved}</td>}
                  <td className="hidden px-2 py-3 md:table-cell">
                    <div className="flex items-center gap-3">
                      <div className="w-36"><ProgressLine percent={percent} label={`${e.name} progress to the next level`} /></div>
                      <span className={`w-9 text-xs text-fg-subtle ${mono}`}>{percent}%</span>
                    </div>
                  </td>
                  <td className={`py-3 pr-5 text-right text-[13px] font-medium text-fg ${mono}`}>{e.points}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-surface-2 px-4 py-3 sm:px-5">
        <p className={`text-xs text-fg-subtle ${mono}`}>
          {data.total ? `${from}–${to} of ${data.total}` : 'No students at this level yet'}
        </p>
        <nav aria-label="Leaderboard pages" className="flex items-center gap-2">
          <button type="button" className={pagerButton} disabled={page <= 1} onClick={() => onPage(page - 1)}>
            <ChevronLeft className="-ml-1 size-3.5" aria-hidden="true" /> Previous
          </button>
          <span className={`min-w-16 text-center text-xs text-fg-subtle ${mono}`}>{page} / {pages}</span>
          <button type="button" className={pagerButton} disabled={page >= pages} onClick={() => onPage(page + 1)}>
            Next <ChevronRight className="-mr-1 size-3.5" aria-hidden="true" />
          </button>
        </nav>
      </div>
    </section>
  )
}

function RankingSkeleton() {
  return (
    <div role="status" aria-label="Loading leaderboard" className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        {[0, 1, 2].map((i) => <div key={i} className="skeleton h-36 rounded-md" style={{ animationDelay: `${i * 120}ms` }} />)}
      </div>
      <div className="skeleton h-80 rounded-md" />
    </div>
  )
}

export default function Leaderboard() {
  const [page, setPage] = useState(1)
  const [level, setLevel] = useState('')
  const { data, loading, error } = useAsync(
    () => fetchLeaderboard({ page, limit: PAGE_SIZE, podium: true, ...(level && { level }) }),
    `leaderboard-${level}-${page}`,
  )
  const me = data?.me

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tighter text-fg">Leaderboard</h1>
        <p className="mt-1 text-sm text-fg-muted">
          {data?.showSolved ? 'Points and solved questions for every student.' : 'Points earned by solving questions: Easy 10, Medium 20, Hard 30.'}
        </p>
      </header>

      {me && (
        <div data-tour="lb-me" className={`grid gap-px overflow-hidden bg-line sm:grid-cols-[auto_auto_1fr] ${panel}`}>
          <div className="bg-surface px-5 py-4">
            <p className="text-xs text-fg-subtle">Your rank</p>
            <p className={`mt-1 text-xl font-semibold tracking-tight text-fg ${mono}`}>#{me.rank} <span className="font-sans text-xs font-normal text-fg-subtle">of {data.overall}</span></p>
          </div>
          <div className="bg-surface px-5 py-4">
            <p className="text-xs text-fg-subtle">Points</p>
            <p className={`mt-1 text-xl font-semibold tracking-tight text-fg ${mono}`}>{me.points} <span className="font-sans text-xs font-normal text-fg-subtle">level {me.level}</span></p>
          </div>
          <div className="min-w-40 bg-surface px-5 py-4">
            <p className="text-xs text-fg-subtle">Next level</p>
            <div className="mt-3"><ProgressLine percent={levelProgress(me.points)} label="Progress to next level" /></div>
            <p className={`mt-2 text-xs text-fg-subtle ${mono}`}>{100 - levelProgress(me.points)} points to level {me.level + 1}</p>
          </div>
        </div>
      )}

      {loading && <RankingSkeleton />}
      {error && <ErrorBlock message={error} />}
      {data && data.overall === 0 && <EmptyState title="No one is ranked yet" text="Solve a question to earn the first points." />}
      {data && data.overall > 0 && (
        <div data-tour="lb-list" className="space-y-6">
          <Podium entries={data.podium ?? []} />
          <StudentsTable
            data={data}
            level={level}
            onLevelChange={(value) => { setLevel(value); setPage(1) }}
            page={page}
            onPage={setPage}
          />
        </div>
      )}
    </div>
  )
}

import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ChevronDown, ChevronLeft, ChevronRight, Crown, Locate } from 'lucide-react'
import { fetchLeaderboard } from '../api/leaderboard'
import useAsync from '../hooks/useAsync'
import { ErrorBlock, EmptyState } from '../components/States'
import Avatar from '../components/ui/Avatar'
import { buttonClasses } from '../components/buttonStyles'

const PAGE_SIZE = 10
const PERIODS = [
  { value: '', label: 'All time', noun: 'all time' },
  { value: 'week', label: 'This week', noun: 'this week' },
  { value: 'month', label: 'This month', noun: 'this month' },
]

function timeLeft(resetsAt) {
  const hours = Math.max(Math.ceil((new Date(resetsAt) - Date.now()) / 3600000), 1)
  return hours >= 48 ? `${Math.floor(hours / 24)} days` : hours > 1 ? `${hours} hours` : 'under an hour'
}

const levelProgress = (points) => points % 100

// Vercel-style surface: 1px hairline border, 6px radius, no shadow, monochrome.
const panel = 'rounded-md border border-line bg-surface'
const mono = 'font-mono tabular-nums'
const pagerButton = 'inline-flex h-8 items-center gap-1 rounded-md border border-line bg-surface px-3 text-[13px] font-medium text-fg transition-colors hover:border-line-strong hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-line disabled:hover:bg-surface'

// Beating someone needs strictly more points than they have, so a tie still costs one more point.
const pointsToPass = (me, other) => Math.max(other.points - me.points, 0) + 1

// What the missing points are worth, in questions (Easy 10, Medium 20, Hard 30).
function inQuestions(points) {
  if (points <= 10) return 'about one Easy question'
  if (points <= 20) return 'about one Medium question'
  if (points <= 30) return 'about one Hard question'
  return `about ${Math.ceil(points / 20)} questions`
}

function ProgressLine({ percent, label }) {
  return (
    <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-label={label} className="h-1 w-full overflow-hidden rounded-full bg-inset">
      <div className="h-full rounded-full bg-fg transition-[width] duration-700" style={{ width: `${percent}%` }} />
    </div>
  )
}

function Badge({ children }) {
  return <span className={`inline-flex items-center rounded-full border border-line px-2 py-px text-xs text-fg-muted ${mono}`}>{children}</span>
}

function YouTag() {
  return <span className="ml-2 rounded-full bg-fg px-1.5 py-px text-[11px] font-medium text-bg">You</span>
}

// The headline: where you are, who is next, and exactly what it takes to pass them.
function Standing({ me, overall, above, below, period }) {
  if (me.rank === null) {
    return (
      <section data-tour="lb-me" aria-label="Your standing" className={`flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6 ${panel}`}>
        <div>
          <p className="text-sm font-medium text-fg">You are not on the board {period.noun} yet</p>
          <p className="mt-1 text-sm text-fg-muted">Solve one question to get ranked{overall ? ` among ${overall} ${overall === 1 ? 'student' : 'students'}` : ' and take the first place'}.</p>
        </div>
        <Link to="/practice" className={buttonClasses()}>Solve a question <ArrowRight className="size-4" aria-hidden="true" /></Link>
      </section>
    )
  }
  const top = Math.max(Math.ceil((me.rank / overall) * 100), 1)
  const leading = me.rank === 1
  const need = above ? pointsToPass(me, above) : 0
  const target = above ? above.points + 1 : 0
  const toTarget = target ? Math.min(Math.round((me.points / target) * 100), 100) : 100
  const lead = below ? me.points - below.points : 0

  return (
    <section data-tour="lb-me" aria-label="Your standing" className={`grid overflow-hidden lg:grid-cols-[auto_1fr] ${panel}`}>
      <div className="flex items-center gap-8 border-b border-line p-5 sm:p-6 lg:border-r lg:border-b-0">
        <div>
          <p className="text-xs text-fg-subtle">Your rank</p>
          <p className={`mt-1 text-5xl font-semibold tracking-tighter text-fg ${mono}`}>#{me.rank}</p>
          <p className={`mt-1.5 text-xs text-fg-subtle ${mono}`}>of {overall} · top {top}%</p>
        </div>
        <div className="space-y-3">
          <div>
            <p className="text-xs text-fg-subtle">{period.value ? `Points ${period.noun}` : 'Points'}</p>
            <p className={`text-xl font-semibold tracking-tight text-fg ${mono}`}>{me.points}</p>
          </div>
          <div>
            <p className="text-xs text-fg-subtle">Level</p>
            <p className={`text-xl font-semibold tracking-tight text-fg ${mono}`}>{me.level}</p>
          </div>
        </div>
      </div>

      <div className="flex flex-col justify-center gap-4 p-5 sm:p-6">
        {leading ? (
          <div>
            <p className="inline-flex items-center gap-2 text-sm font-medium text-fg">
              <Crown className="size-4 text-warn" aria-hidden="true" /> You are first.
            </p>
            <p className="mt-1 text-sm text-fg-muted">
              {below ? `${lead === 0 ? 'Tied on points with' : `${lead} points ahead of`} ${below.name}. Keep solving to stay on top.` : 'Nobody is ranked below you yet.'}
            </p>
          </div>
        ) : above ? (
          <div>
            <p className="text-xs text-fg-subtle">Next to pass</p>
            <p className="mt-1 flex flex-wrap items-center gap-x-2 text-sm text-fg">
              <Avatar name={above.name} src={above.avatarUrl} className="size-6 text-[10px]" />
              <span className="font-medium">{above.name}</span>
              <span className={`text-fg-subtle ${mono}`}>#{above.rank} · {above.points} pts</span>
            </p>
            <p className="mt-3 text-sm text-fg-muted">
              <span className={`font-semibold text-fg ${mono}`}>{need} {need === 1 ? 'point' : 'points'}</span> to move up, {inQuestions(need)}.
            </p>
            <div className="mt-3"><ProgressLine percent={toTarget} label={`Progress to passing ${above.name}`} /></div>
          </div>
        ) : null}
        <Link to="/practice" className={buttonClasses({ className: 'self-start' })}>
          {me.points === 0 ? 'Solve your first question' : 'Solve a question'} <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </div>
    </section>
  )
}

// The people right above and below you, with the points between you.
function Around({ me, neighbors }) {
  return (
    <section aria-label="Around you" className="space-y-3">
      <h2 className="text-sm font-medium text-fg">Around you</h2>
      <ol className={`divide-y divide-line overflow-hidden ${panel}`}>
        {neighbors.map((e) => {
          const gap = e.points - me.points
          return (
            <li key={e.id} aria-current={e.you ? 'true' : undefined} className={`flex items-center gap-3 px-4 py-3 ${e.you ? 'bg-surface-2' : ''}`}>
              <span className={`w-7 text-[13px] text-fg-subtle ${mono}`}>{e.rank}</span>
              <Avatar name={e.name} src={e.avatarUrl} className="size-7 text-[11px]" />
              <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-fg">{e.name}{e.you && <YouTag />}</span>
              <span className={`text-right text-xs ${mono} ${e.you ? 'text-fg' : e.rank < me.rank ? 'text-fg-muted' : 'text-fg-subtle'}`}>
                {e.you ? `${e.points} pts` : gap > 0 ? `+${gap}` : gap < 0 ? `−${-gap}` : 'tied'}
              </span>
            </li>
          )
        })}
      </ol>
      <p className="text-xs text-fg-subtle">Numbers show how many points each person is ahead of or behind you.</p>
    </section>
  )
}

// Top three as separate cards, first place raised in the middle on wide screens.
function Podium({ entries }) {
  const byPlace = [...entries].sort((a, b) => a.rank - b.rank)
  return (
    <ol aria-label="Top three" className="grid items-end gap-3 sm:grid-cols-3">
      {byPlace.map((e) => {
        const first = e.rank === 1
        return (
          <li
            key={e.id}
            aria-label={`Place ${e.rank}`}
            className={`flex flex-col gap-4 p-5 max-sm:flex-row max-sm:items-center max-sm:gap-3 max-sm:p-3.5 ${panel} ${first ? 'sm:order-2 sm:pt-8' : e.rank === 2 ? 'sm:order-1' : 'sm:order-3'} ${e.you ? 'border-fg' : first ? 'border-line-strong' : ''}`}
          >
            <div className="flex items-center justify-between max-sm:contents">
              <span className={`inline-flex w-8 shrink-0 items-center gap-1.5 text-xs text-fg-subtle ${mono}`}>
                {first && <Crown className="size-3.5 text-warn" aria-hidden="true" />}#{e.rank}
              </span>
              <span className="max-sm:hidden"><Badge>Lv {e.level}</Badge></span>
            </div>
            <div className="flex min-w-0 items-center gap-3 max-sm:flex-1">
              <Avatar name={e.name} src={e.avatarUrl} className={first ? 'size-12 text-base' : 'size-10 text-sm'} />
              <p className="min-w-0 truncate text-sm font-medium text-fg">{e.name}{e.you && <YouTag />}</p>
            </div>
            <p className={`font-semibold tracking-tighter text-fg ${mono} ${first ? 'text-4xl' : 'text-3xl'} max-sm:text-xl`}>
              {e.points}
              <span className="ml-1.5 font-sans text-xs font-normal tracking-normal text-fg-subtle">pts</span>
            </p>
          </li>
        )
      })}
    </ol>
  )
}

function StudentsTable({ data, level, onLevelChange, page, onPage, onJump, period }) {
  const showProgress = !period.value
  const pages = Math.max(Math.ceil(data.total / PAGE_SIZE), 1)
  const from = data.entries.length ? data.entries[0].rank : 0
  const to = data.entries.length ? data.entries[data.entries.length - 1].rank : 0
  const me = data.me
  const meOnPage = data.entries.some((e) => e.you)

  return (
    <section aria-label="All students" className={`overflow-hidden ${panel}`}>
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5">
        <div className="flex items-center gap-2.5">
          <h2 className="text-sm font-medium text-fg">{period.value ? `Ranked ${period.noun}` : 'All students'}</h2>
          <Badge>{data.overall}</Badge>
        </div>
        <div className="flex items-center gap-2">
          {me && me.rank !== null && !meOnPage && (
            <button type="button" onClick={onJump} className={pagerButton}>
              <Locate className="-ml-1 size-3.5" aria-hidden="true" /> Find me
            </button>
          )}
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
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <caption className="sr-only">Students ranked by points</caption>
          <thead>
            <tr className="border-y border-line bg-surface-2 text-xs text-fg-subtle">
              <th scope="col" className="w-16 py-2 text-center font-medium">Rank</th>
              <th scope="col" className="px-2 py-2 font-medium">Student</th>
              <th scope="col" className="hidden w-24 px-2 py-2 font-medium sm:table-cell">Level</th>
              {data.showSolved && <th scope="col" className="w-20 px-2 py-2 text-right font-medium">Solved</th>}
              {showProgress && <th scope="col" className="hidden w-56 px-2 py-2 font-medium md:table-cell">Level progress</th>}
              {me && <th scope="col" className="hidden w-24 px-2 py-2 text-right font-medium sm:table-cell">vs you</th>}
              <th scope="col" className="w-20 py-2 pr-5 text-right font-medium">Points</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {data.entries.map((e) => {
              const percent = levelProgress(e.points)
              const gap = me ? e.points - me.points : 0
              return (
                <tr key={e.id} aria-current={e.you ? 'true' : undefined} className={`transition-colors hover:bg-surface-2 ${e.you ? 'bg-surface-2 shadow-[inset_2px_0_0_var(--color-fg)]' : ''}`}>
                  <td className={`w-16 py-3 text-center text-[13px] ${e.rank <= 3 ? 'font-semibold text-fg' : 'text-fg-subtle'} ${mono}`}>{e.rank}</td>
                  <td className="w-full max-w-0 px-2 py-3 sm:w-auto sm:max-w-none">
                    <div className="flex min-w-0 items-center gap-3">
                      <Avatar name={e.name} src={e.avatarUrl} />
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
                  {showProgress && (
                    <td className="hidden px-2 py-3 md:table-cell">
                      <div className="flex items-center gap-3">
                        <div className="w-36"><ProgressLine percent={percent} label={`${e.name} progress to the next level`} /></div>
                        <span className={`w-9 text-xs text-fg-subtle ${mono}`}>{percent}%</span>
                      </div>
                    </td>
                  )}
                  {me && (
                    <td className={`hidden px-2 py-3 text-right text-xs sm:table-cell ${mono} ${gap > 0 ? 'text-fg-muted' : 'text-fg-subtle'}`}>
                      {e.you ? '–' : gap > 0 ? `+${gap}` : gap < 0 ? `−${-gap}` : 'tied'}
                    </td>
                  )}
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
      <div className="skeleton h-40 rounded-md" />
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
  const [periodValue, setPeriodValue] = useState('')
  const period = PERIODS.find((p) => p.value === periodValue)
  const state = useAsync(
    () => fetchLeaderboard({ page, limit: PAGE_SIZE, podium: true, ...(periodValue && { period: periodValue }), ...(level && { level }) }),
    `leaderboard-${periodValue}-${level}-${page}`,
  )
  // Keep showing the previous page while the next one loads, so paging does not flash a skeleton.
  const [kept, setKept] = useState(null)
  if (state.data && state.data !== kept) setKept(state.data)
  const { loading, error } = state
  // ...but never from another period, which would show last week's numbers under this month's heading.
  const data = state.data ?? ((kept?.period ?? '') === periodValue ? kept : null)
  const me = data?.me
  const above = me && data.neighbors?.find((e) => e.rank === me.rank - 1)
  const below = me && data.neighbors?.find((e) => e.rank === me.rank + 1)
  const jumpToMe = () => { setLevel(''); setPage(Math.ceil(me.rank / PAGE_SIZE)) }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tighter text-fg sm:text-2xl">Leaderboard</h1>
          <p className="mt-1 text-sm text-fg-muted">
            {periodValue
              ? `Points earned ${period.noun}. ${data?.resetsAt ? `The board resets in ${timeLeft(data.resetsAt)}.` : ''}`
              : data?.showSolved ? 'Points and solved questions for every student.' : 'Points earned by solving questions: Easy 10, Medium 20, Hard 30.'}
          </p>
        </div>
        <div className="flex h-8 items-center rounded-md border border-line p-0.5" role="group" aria-label="Time period">
          {PERIODS.map((p) => (
            <button
              key={p.label}
              type="button"
              aria-pressed={periodValue === p.value}
              onClick={() => { setPeriodValue(p.value); setLevel(''); setPage(1) }}
              className={`h-full rounded px-3 text-[13px] transition-colors ${periodValue === p.value ? 'bg-fg font-medium text-bg' : 'text-fg-muted hover:text-fg'}`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </header>

      {loading && !data && <RankingSkeleton />}
      {error && <ErrorBlock message={error} />}
      {data && data.overall === 0 && (
        <>
          {me && <Standing me={me} overall={0} period={period} />}
          <EmptyState title={periodValue ? `Nobody has scored ${period.noun} yet` : 'No one is ranked yet'} text="Solve a question to earn the first points." />
        </>
      )}
      {data && data.overall > 0 && (
        <>
          {me && <Standing me={me} overall={data.overall} above={above} below={below} period={period} />}
          <Podium entries={data.podium ?? []} />
          <div data-tour="lb-list" className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start">
            <StudentsTable
              data={data}
              level={level}
              onLevelChange={(value) => { setLevel(value); setPage(1) }}
              page={page}
              onPage={setPage}
              onJump={jumpToMe}
              period={period}
            />
            {me && data.neighbors?.length > 1 && (
              <div className="max-lg:order-first"><Around me={me} neighbors={data.neighbors} /></div>
            )}
          </div>
        </>
      )}
    </div>
  )
}

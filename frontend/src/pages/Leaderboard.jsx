import PlanBadge from '../components/PlanBadge'
import { MEDALS, titleOf } from '../utils/levels'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ChevronDown, ChevronLeft, ChevronRight, Locate } from 'lucide-react'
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

function cheer(rank, overall, need) {
  if (rank === 1) return 'You are on top. Everyone is chasing you! 👑'
  if (rank <= 3) return 'You made the podium! 🔥'
  if (need && need <= 20) return 'So close. One question could do it! 🚀'
  if (rank / overall <= 0.1) return 'You are in the top 10%. 💪'
  return 'Every question moves you up. Go get them! ⚡'
}

// Rounded, monochrome surfaces; the fun comes from emoji, titles and motion, not colour.
const panel = 'rounded-2xl border border-line bg-surface'
const mono = 'font-mono tabular-nums'
const pagerButton = 'inline-flex h-9 items-center gap-1 rounded-full border border-line bg-surface px-4 text-[13px] font-medium text-fg transition-colors hover:border-line-strong hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-line disabled:hover:bg-surface'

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
    <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-label={label} className="h-2 w-full overflow-hidden rounded-full bg-inset">
      <div className="h-full rounded-full bg-fg transition-[width] duration-700" style={{ width: `${percent}%` }} />
    </div>
  )
}

function Badge({ children }) {
  return <span className={`inline-flex items-center rounded-full border border-line bg-inset px-2.5 py-0.5 text-xs text-fg-muted ${mono}`}>{children}</span>
}

function LevelChip({ level }) {
  const [emoji, name] = titleOf(level)
  return <span className="inline-flex items-center gap-1 rounded-full border border-line bg-inset px-2.5 py-0.5 text-xs text-fg-muted"><span aria-hidden="true">{emoji}</span>{name} <span className={mono}>· Lv {level}</span></span>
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
        <Link to="/tasks" className={buttonClasses()}>Solve a question <ArrowRight className="size-4" aria-hidden="true" /></Link>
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
          <p className={`mt-1 text-5xl font-semibold tracking-tighter text-fg sm:text-6xl ${mono}`}>{MEDALS[me.rank] ?? '#'}{MEDALS[me.rank] ? '' : me.rank}</p>
          <p className={`mt-1.5 text-xs text-fg-subtle ${mono}`}>of {overall} · top {top}%</p>
        </div>
        <div className="space-y-3">
          <div>
            <p className="text-xs text-fg-subtle">{period.value ? `Points ${period.noun}` : 'Points'}</p>
            <p className={`text-xl font-semibold tracking-tight text-fg ${mono}`}>{me.points}</p>
            {!period.value && me.contestPoints > 0 && (
              <p className="text-[11px] text-fg-subtle" title="One tenth of each daily contest score is added to your points">
                <span className={mono}>{me.points - me.contestPoints}</span> from questions · <span className={mono}>⚡{me.contestPoints}</span> from contests
              </p>
            )}
          </div>
          <div>
            <p className="text-xs text-fg-subtle">Level</p>
            <p className={`text-xl font-semibold tracking-tight text-fg ${mono}`}>{me.level}</p>
          </div>
        </div>
      </div>

      <div className="flex flex-col justify-center gap-4 p-5 sm:p-6">
        <p className="text-base font-semibold tracking-tight text-fg sm:text-lg">{cheer(me.rank, overall, need)}</p>
        {leading ? (
          <div>
            <p className="text-sm text-fg-muted">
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
        <Link to="/tasks" className={buttonClasses({ className: 'self-start' })}>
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
      <h2 className="text-base font-semibold text-fg">👀 Around you</h2>
      <ol className={`divide-y divide-line overflow-hidden ${panel}`}>
        {neighbors.map((e) => {
          const gap = e.points - me.points
          return (
            <li key={e.id} aria-current={e.you ? 'true' : undefined} className={`flex items-center gap-3 px-4 py-3 ${e.you ? 'bg-surface-2' : ''}`}>
              <span className={`w-7 text-[13px] text-fg-subtle ${mono}`}>{MEDALS[e.rank] ?? e.rank}</span>
              <Avatar name={e.name} src={e.avatarUrl} className="size-7 text-[11px]" />
              <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-fg"><Link to={`/u/${e.id}`} className="hover:underline">{e.name}</Link>{e.you && <YouTag />}</span>
              <PlanBadge tier={e.tier} compact />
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

// Top three on a podium: first place is tallest and in the middle on wide screens.
function Podium({ entries }) {
  const byPlace = [...entries].sort((a, b) => a.rank - b.rank)
  return (
    <ol aria-label="Top three" className="grid items-end gap-3 sm:grid-cols-3">
      {byPlace.map((e, i) => {
        const first = e.rank === 1
        return (
          <li
            key={e.id}
            aria-label={`Place ${e.rank}`}
            style={{ animationDelay: `${i * 90}ms` }}
            className={`chat-in relative flex flex-col items-center gap-2 p-5 text-center max-sm:flex-row max-sm:gap-3 max-sm:p-3.5 max-sm:text-left ${panel} ${first ? 'sm:order-2 sm:pt-9 sm:pb-8' : e.rank === 2 ? 'sm:order-1 sm:pb-6' : 'sm:order-3'} ${e.you ? 'border-fg' : first ? 'border-line-strong' : ''}`}
          >
            <span className={`${first ? 'text-4xl sm:-mb-1' : 'text-3xl'} leading-none max-sm:text-3xl`} aria-hidden="true">{MEDALS[e.rank]}</span>
            <Link to={`/u/${e.id}`} className="relative rounded-full" aria-label={`Open ${e.name}'s profile`}>
              <Avatar name={e.name} src={e.avatarUrl} className={`${first ? 'size-16 text-xl' : 'size-12 text-base'} ring-2 ring-line-strong max-sm:size-11`} />
            </Link>
            <div className="min-w-0 max-sm:flex-1">
              <p className="flex items-center justify-center gap-1.5 text-sm font-semibold text-fg max-sm:justify-start"><Link to={`/u/${e.id}`} className="truncate hover:underline">{e.name}</Link><PlanBadge tier={e.tier} compact />{e.you && <YouTag />}</p>
              <div className="mt-1 max-sm:hidden"><LevelChip level={e.level} /></div>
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
          <h2 className="text-base font-semibold text-fg">{period.value ? `Ranked ${period.noun}` : 'Everyone'}</h2>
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
              className="h-9 appearance-none rounded-full border border-line bg-surface pr-8 pl-4 text-[13px] text-fg outline-none transition-colors hover:border-line-strong focus-visible:border-fg"
            >
              <option value="">All levels</option>
              {data.levels.map((value) => <option key={value} value={value}>Level {value}</option>)}
            </select>
            <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 size-3.5 -translate-y-1/2 text-fg-subtle" aria-hidden="true" />
          </div>
        </div>
      </div>

      <ol className="divide-y divide-line border-t border-line">
        {data.entries.map((e) => {
          const percent = levelProgress(e.points)
          const gap = me ? e.points - me.points : 0
          return (
            <li key={e.id} aria-current={e.you ? 'true' : undefined} className={`flex items-center gap-3 px-4 py-3 transition-colors hover:bg-surface-2 sm:gap-4 sm:px-5 ${e.you ? 'bg-surface-2 shadow-[inset_3px_0_0_var(--color-fg)]' : ''}`}>
              <span className={`w-8 shrink-0 text-center ${MEDALS[e.rank] ? 'text-xl' : 'text-[13px] text-fg-subtle'} ${mono}`}>{MEDALS[e.rank] ?? e.rank}</span>
              <Link to={`/u/${e.id}`} className="shrink-0 rounded-full" aria-label={`Open ${e.name}'s profile`}><Avatar name={e.name} src={e.avatarUrl} className="size-10 text-sm" /></Link>
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2 text-sm font-medium text-fg"><Link to={`/u/${e.id}`} className="truncate hover:underline">{e.name}</Link><PlanBadge tier={e.tier} compact />{e.you && <YouTag />}</p>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                  <LevelChip level={e.level} />
                  {data.showSolved && <span className={`text-xs text-fg-subtle ${mono}`}>{e.solved} solved</span>}
                </div>
                {showProgress && (
                  <div className="mt-2 flex items-center gap-2 md:hidden">
                    <div className="w-28"><ProgressLine percent={percent} label={`${e.name} progress to the next level`} /></div>
                    <span className={`text-[11px] text-fg-subtle ${mono}`}>{percent}%</span>
                  </div>
                )}
              </div>
              {showProgress && (
                <div className="hidden w-40 shrink-0 items-center gap-2 md:flex">
                  <div className="flex-1"><ProgressLine percent={percent} label={`${e.name} progress to the next level`} /></div>
                  <span className={`w-9 text-xs text-fg-subtle ${mono}`}>{percent}%</span>
                </div>
              )}
              {me && (
                <span className={`hidden w-16 shrink-0 rounded-full px-2 py-0.5 text-center text-xs sm:block ${mono} ${e.you ? '' : `border border-line ${gap > 0 ? 'text-fg-muted' : 'text-fg-subtle'}`}`}>
                  {e.you ? '' : gap > 0 ? `+${gap}` : gap < 0 ? `−${-gap}` : 'tied'}
                </span>
              )}
              {e.contestPoints > 0 && (
                <span className={`hidden shrink-0 rounded-full bg-warn-soft px-1.5 py-0.5 text-[10.5px] text-warn sm:inline ${mono}`} title={`${e.contestPoints} of these points came from daily contests`}>⚡{e.contestPoints}</span>
              )}
              <span className={`w-14 shrink-0 text-right text-sm font-semibold text-fg ${mono}`}>{e.points}<span className="ml-0.5 font-sans text-[11px] font-normal text-fg-subtle"> pts</span></span>
            </li>
          )
        })}
      </ol>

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
      <div className="skeleton h-40 rounded-2xl" />
      <div className="grid gap-3 sm:grid-cols-3">
        {[0, 1, 2].map((i) => <div key={i} className="skeleton h-36 rounded-2xl" style={{ animationDelay: `${i * 120}ms` }} />)}
      </div>
      <div className="skeleton h-80 rounded-2xl" />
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
    <div className="mx-auto max-w-6xl space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-center gap-4">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl border border-line bg-surface text-2xl sm:size-14 sm:text-3xl" aria-hidden="true">🏆</span>
          <div>
          <h1 className="text-xl font-semibold tracking-tight text-fg sm:text-3xl">Leaderboard</h1>
          <p className="mt-0.5 text-sm text-fg-muted">
            {periodValue
              ? `Points earned ${period.noun}. ${data?.resetsAt ? `The board resets in ${timeLeft(data.resetsAt)}.` : ''}`
              : data?.showSolved ? 'Points and solved questions for every student.' : 'Points from solving questions (Easy 10, Medium 20, Hard 30), plus ⚡ one tenth of each daily contest score.'}
          </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5" role="group" aria-label="Time period">
          {PERIODS.map((p) => (
            <button
              key={p.label}
              type="button"
              aria-pressed={periodValue === p.value}
              onClick={() => { setPeriodValue(p.value); setLevel(''); setPage(1) }}
              className={`h-9 rounded-full border px-4 text-[13px] transition-colors ${periodValue === p.value ? 'border-fg bg-fg font-medium text-bg' : 'border-line bg-surface text-fg-muted hover:border-line-strong hover:text-fg'}`}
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

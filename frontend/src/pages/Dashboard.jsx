import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, BookOpen, Globe, Target, Terminal, Trophy } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { fetchOverview } from '../api/tasks'
import { fetchSubmissionActivity, fetchSubmissions } from '../api/execute'
import { fetchLeaderboard } from '../api/leaderboard'
import { taskPath, topicPath } from '../utils/languageRoutes'
import ProgressRing from '../components/ui/ProgressRing'
import Avatar from '../components/ui/Avatar'
import useAsync from '../hooks/useAsync'
import { LoadingBlock, ErrorBlock, EmptyState } from '../components/States'
import { DifficultyBadge } from '../components/Badges'
import { buttonClasses } from '../components/buttonStyles'
import { submissionView } from '../utils/submissionView'
import { timeAgo } from '../utils/timeAgo'
import { GOAL_OPTIONS, getStreak, readGoal, saveGoal } from '../utils/streak'

const LANGUAGES = [
  { id: 'c', name: 'C programming', mark: 'C', to: '/tasks' },
  { id: 'javascript', name: 'JavaScript', mark: 'JS', to: '/javascript' },
  { id: 'python', name: 'Python', mark: 'Py', to: '/python' },
]
const LANGUAGE_NAMES = Object.fromEntries(LANGUAGES.map((l) => [l.id, l.name]))
// Same as the server: points per solved question, and 100 points per level.
const POINTS = { Easy: 10, Medium: 20, Hard: 30 }
const PER_LEVEL = 100
const SOLVED_MILESTONES = [1, 5, 10, 25, 50, 100, 200, 300, 400, 500]
const STREAK_MILESTONES = [3, 7, 14, 30, 60, 100, 365]

const mono = 'font-mono tabular-nums'
const panel = 'rounded-2xl border border-line bg-surface'

const SHORTCUTS = [
  { label: 'Quiz zone', hint: 'Quick questions', to: '/quiz-zone', icon: Target },
  { label: 'Playground', hint: 'Run any C code', to: '/playground', icon: Terminal },
  { label: 'Python guide', hint: 'Short lessons', to: '/python/guide', icon: BookOpen },
  { label: 'HTML course', hint: 'Build web pages', to: '/web-development/html', icon: Globe },
]

// Dot colour per verdict; anything unlisted is neutral.
const verdictDot = {
  Accepted: 'bg-success',
  Completed: 'bg-success',
  'Wrong Answer': 'bg-danger',
  'Runtime Error': 'bg-danger',
  'Compilation Error': 'bg-warn',
  'Time Limit Exceeded': 'bg-warn',
}

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

function greeting() {
  const hour = new Date().getHours()
  return hour < 5 ? 'Still up' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
}

/** One line under the greeting that gives a reason to start now. The most urgent reason wins. */
function nudge({ streak, goal, toNextLevel, level, continueTask }) {
  if (!continueTask) return 'You have solved every question here. Try the quiz zone or build something in the playground.'
  if (streak?.atRisk) return `Your ${streak.current}-day streak ends at midnight. One submission keeps it alive.`
  if (streak && streak.doneToday >= goal) return 'Today’s goal is done. Anything more is a bonus 🎉'
  if (toNextLevel <= POINTS[continueTask.difficulty]) return `Just ${toNextLevel} points to level ${level + 1}. This question gets you there.`
  if (continueTask.attempted) return 'You have a question in progress. Pick up where you stopped.'
  if (streak && streak.current === 0) return 'Solve one question today to start a streak.'
  return 'Small steps win. One question a day keeps you moving.'
}

function SectionHeading({ children, action }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="text-[15px] font-semibold tracking-tight text-fg">{children}</h2>
      {action}
    </div>
  )
}

const viewAll = (to, label = 'View all') => (
  <Link to={to} className="inline-flex items-center gap-1 text-[13px] text-fg-muted transition-colors hover:text-fg">
    {label} <ArrowRight className="size-3.5" aria-hidden="true" />
  </Link>
)

function Bar({ percent, tone = 'bg-fg', label }) {
  const p = Math.max(0, Math.min(100, percent))
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-inset" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={p} aria-label={label}>
      <div className={`grow-x h-full rounded-full ${p >= 100 ? 'bg-success' : tone}`} style={{ width: `${p}%` }} />
    </div>
  )
}

/** The big card at the top: the next question, what it is worth, and today's goal. */
function Hero({ firstName, continueTask, streak, goal, onGoal, line }) {
  const done = streak?.doneToday ?? 0
  const goalPercent = Math.min(100, Math.round((done / goal) * 100))
  const reached = done >= goal
  return (
    <section aria-label="Continue learning" className={`overflow-hidden ${panel}`}>
      <div className="grid lg:grid-cols-[minmax(0,1fr)_17rem]">
        <div className="p-6 sm:p-8">
          <h2 className="text-2xl font-semibold tracking-tighter text-fg sm:text-3xl">
            {greeting()}, {firstName} <span className="chat-wave" aria-hidden="true">👋</span>
          </h2>
          <p className="mt-1.5 text-[15px] text-fg-muted">{line}</p>

          {continueTask ? (
            <div className="mt-7 rounded-2xl border border-line bg-surface-2 p-5">
              <p className="text-xs font-medium text-fg-subtle">{continueTask.attempted ? 'Continue where you stopped' : 'Up next'}</p>
              <h3 className="mt-1.5 text-xl font-semibold tracking-tight text-fg">{continueTask.title}</h3>
              <div className="mt-3 flex flex-wrap items-center gap-2 text-[13px] text-fg-muted">
                <span className="rounded-full border border-line bg-surface px-2.5 py-0.5">{LANGUAGE_NAMES[continueTask.language] ?? 'C programming'}</span>
                <DifficultyBadge level={continueTask.difficulty} />
                <span className="rounded-full bg-fg px-2.5 py-0.5 text-xs font-semibold text-bg">+{POINTS[continueTask.difficulty] ?? 10} points</span>
              </div>
              <div className="mt-5 flex flex-wrap items-center gap-3">
                {/* A question you were in the middle of opens straight in the editor; anything new opens its topic first. */}
                <Link to={continueTask.attempted || !continueTask.category ? taskPath(continueTask.language, continueTask.slug) : topicPath(continueTask.language, continueTask.category)} className={buttonClasses({ size: 'lg', className: 'max-sm:w-full' })}>
                  {continueTask.attempted ? 'Continue question' : 'Start learning'} <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
                <Link to={LANGUAGES.find((l) => l.id === continueTask.language)?.to ?? '/tasks'} className="text-[13px] text-fg-muted transition-colors hover:text-fg">
                  or pick another question
                </Link>
              </div>
            </div>
          ) : (
            <div className="mt-7 flex flex-wrap gap-3">
              <Link to="/quiz-zone" className={buttonClasses({ size: 'lg' })}>Open the quiz zone <ArrowRight className="size-4" aria-hidden="true" /></Link>
              <Link to="/playground" className={buttonClasses({ size: 'lg', variant: 'secondary' })}>Playground</Link>
            </div>
          )}
        </div>

        {/* Today's goal */}
        <div className="flex flex-col items-center justify-center gap-4 border-line bg-surface-2/60 p-6 max-lg:border-t lg:border-l">
          <ProgressRing percent={goalPercent} size={132} stroke={9} label="Today’s goal">
            <span className="flex flex-col items-center">
              <span className={`text-3xl font-semibold tracking-tighter text-fg ${mono}`}>{Math.min(done, goal)}/{goal}</span>
              <span className="mt-0.5 font-sans text-[11px] font-normal text-fg-subtle">today</span>
            </span>
          </ProgressRing>
          <p className="text-center text-[13px] text-fg-muted">
            {reached ? 'Goal reached 🎉' : `${plural(goal - done, 'submission')} to today’s goal`}
          </p>
          <div className="flex w-full gap-1.5" role="group" aria-label="Daily goal">
            {GOAL_OPTIONS.map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={goal === value}
                onClick={() => onGoal(value)}
                className={`h-8 flex-1 rounded-full border text-xs transition-colors ${goal === value ? 'border-fg bg-fg font-medium text-bg' : 'border-line text-fg-muted hover:border-line-strong hover:text-fg'}`}
              >
                {value}/day
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

function StatTile({ label, value, detail, children, to }) {
  const body = (
    <>
      <p className="text-xs text-fg-subtle">{label}</p>
      <p className={`mt-1.5 text-2xl font-semibold tracking-tighter text-fg ${mono}`}>{value}</p>
      <div className="mt-2 min-h-4">{children ?? <p className="truncate text-xs text-fg-subtle">{detail}</p>}</div>
    </>
  )
  const cls = `block px-5 py-4 ${panel}`
  return to
    ? <Link to={to} className={`${cls} lift hover:border-line-strong`}>{body}</Link>
    : <div className={cls}>{body}</div>
}

/** Seven days, ending today: a flame for each day with a submission. */
function WeekCard({ activity, streak }) {
  const counts = new Map(activity.activity.map(({ date, count }) => [date, count]))
  const today = Date.parse(`${activity.asOf}T00:00:00Z`)
  const days = Array.from({ length: 7 }, (_, i) => {
    const ms = today - (6 - i) * 86400000
    const key = new Date(ms).toISOString().slice(0, 10)
    return { key, count: counts.get(key) ?? 0, today: i === 6, name: new Date(ms).toLocaleDateString(undefined, { weekday: 'narrow', timeZone: 'UTC' }) }
  })
  const best = Math.max(streak.longest, streak.current)
  return (
    <section aria-label="This week" className={`p-5 ${panel}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs text-fg-subtle">Day streak</p>
          <p className="mt-1 flex items-center gap-2">
            <span className={`text-2xl leading-none ${streak.current ? '' : 'opacity-40 grayscale'}`} aria-hidden="true">🔥</span>
            <span className={`text-2xl font-semibold tracking-tighter text-fg ${mono}`}>{streak.current}</span>
            <span className="text-sm text-fg-muted">{streak.current === 1 ? 'day' : 'days'}</span>
          </p>
        </div>
        <p className={`text-right text-xs text-fg-subtle ${mono}`}>Best {plural(best, 'day')}</p>
      </div>
      <ol className="mt-5 grid grid-cols-7 gap-1.5">
        {days.map((d) => (
          <li key={d.key} className="flex flex-col items-center gap-1.5" title={`${d.key}: ${plural(d.count, 'submission')}`}>
            <span className={`grid aspect-square w-full max-w-10 place-items-center rounded-xl border text-base ${d.count ? 'border-transparent bg-fg' : d.today ? 'border-dashed border-line-strong' : 'border-line bg-surface-2'}`}>
              {d.count ? <span aria-hidden="true">🔥</span> : null}
              <span className="sr-only">{d.count ? 'active' : 'no submissions'}</span>
            </span>
            <span className={`text-[11px] ${d.today ? 'font-semibold text-fg' : 'text-fg-subtle'}`}>{d.name}</span>
          </li>
        ))}
      </ol>
    </section>
  )
}

/** The next few things within reach: a level, a solved count and a streak length. */
function GoalsCard({ points, level, solved, streak }) {
  const toLevel = PER_LEVEL - (points % PER_LEVEL)
  const nextSolved = SOLVED_MILESTONES.find((n) => n > solved)
  const prevSolved = [...SOLVED_MILESTONES].reverse().find((n) => n <= solved) ?? 0
  const current = streak?.current ?? 0
  const nextStreak = STREAK_MILESTONES.find((n) => n > current)
  const goals = [
    { emoji: '⭐', title: `Reach level ${level + 1}`, detail: `${toLevel} points to go · about ${plural(Math.ceil(toLevel / POINTS.Easy), 'easy question')}`, percent: points % PER_LEVEL },
    nextSolved && { emoji: '✅', title: nextSolved === 1 ? 'Solve your first question' : `Solve ${nextSolved} questions`, detail: `${nextSolved - solved} more`, percent: ((solved - prevSolved) / (nextSolved - prevSolved)) * 100 },
    streak && nextStreak && { emoji: '🔥', title: `${nextStreak}-day streak`, detail: current ? `${plural(nextStreak - current, 'day')} to go` : 'Start today', percent: (current / nextStreak) * 100 },
  ].filter(Boolean)
  return (
    <section aria-label="Next goals" className={`p-5 ${panel}`}>
      <SectionHeading>Next goals</SectionHeading>
      <ul className="mt-4 space-y-4">
        {goals.map((g) => (
          <li key={g.title}>
            <div className="flex items-center gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-line bg-surface-2 text-base" aria-hidden="true">{g.emoji}</span>
              <div className="min-w-0 flex-1">
                <p className="text-[13.5px] font-medium text-fg">{g.title}</p>
                <p className="truncate text-xs text-fg-subtle">{g.detail}</p>
              </div>
            </div>
            <div className="mt-2 pl-12"><Bar percent={g.percent} label={g.title} /></div>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** The students right around you, so the next person to pass is in view. Admins see the top three. */
function LeagueCard({ board }) {
  const rows = board.me ? board.neighbors ?? [] : board.entries ?? []
  if (!rows.length) return null
  const meIndex = rows.findIndex((r) => r.you)
  const above = meIndex > 0 ? rows[meIndex - 1] : null
  const gap = above ? above.points - rows[meIndex].points + 1 : 0
  return (
    <section aria-label="Your league" className={`p-5 ${panel}`}>
      <SectionHeading action={viewAll('/leaderboard', 'Leaderboard')}>{board.me ? 'Your league' : 'Top students'}</SectionHeading>
      {board.me && (
        <p className="mt-1 text-[13px] text-fg-muted">
          {meIndex === 0 && board.me.rank === 1 ? 'You are number one. Stay ahead! 🏆' : above ? <>Earn <span className={`font-semibold text-fg ${mono}`}>{gap}</span> {gap === 1 ? 'point' : 'points'} to pass {above.name.split(' ')[0]}.</> : `You are #${board.me.rank} of ${board.overall}.`}
        </p>
      )}
      <ol className="mt-3 space-y-1">
        {rows.map((r) => (
          <li key={r.id} className={`flex items-center gap-3 rounded-xl px-2.5 py-2 ${r.you ? 'bg-inset' : ''}`}>
            <span className={`w-7 text-xs text-fg-subtle ${mono}`}>#{r.rank}</span>
            <Avatar name={r.name} src={r.avatarUrl} className="size-7 text-[10px]" />
            <span className={`min-w-0 flex-1 truncate text-[13px] ${r.you ? 'font-semibold text-fg' : 'text-fg-muted'}`}>{r.you ? 'You' : r.name}</span>
            <span className={`text-xs text-fg-muted ${mono}`}>{r.points}</span>
          </li>
        ))}
      </ol>
    </section>
  )
}

function PathCard({ language, state, index }) {
  const percent = state.total ? Math.round((state.completed / state.total) * 100) : 0
  const next = state.continueTask
  return (
    <Link to={language.to} className={`lift group flex flex-col p-5 hover:border-line-strong ${panel}`} style={{ '--i': index }}>
      <div className="flex items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-line bg-surface-2 font-mono text-[13px] font-semibold text-fg">{language.mark}</span>
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-[14.5px] font-semibold text-fg">{language.name}</h3>
          <p className="text-xs text-fg-subtle">{plural(state.topics, 'topic')}</p>
        </div>
        <span className={`text-lg font-semibold tracking-tight text-fg ${mono}`}>{percent}%</span>
      </div>
      <div className="mt-4"><Bar percent={percent} label={`${language.name} progress`} /></div>
      <p className={`mt-2 text-xs text-fg-subtle ${mono}`}>{state.completed}/{state.total} solved</p>
      <div className="mt-4 flex items-center justify-between gap-2 border-t border-line pt-3 text-[13px]">
        <span className="min-w-0 truncate text-fg-muted">
          {state.completed === state.total ? 'All done. Review the path' : next ? <>Next: <span className="text-fg">{next.title}</span></> : 'Open the path'}
        </span>
        <ArrowRight className="size-3.5 shrink-0 text-fg-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-fg" aria-hidden="true" />
      </div>
    </Link>
  )
}

/** Recent submissions, with repeats of the same result folded into one row ("×3"). */
function RecentList({ submissions }) {
  const rows = []
  for (const s of submissions) {
    const last = rows.at(-1)
    const key = `${s.kind ?? 'code'}:${s.taskId ?? s.task?.slug}:${s.status}`
    if (last && last.key === key) last.times += 1
    else rows.push({ s, key, times: 1 })
  }
  return (
    <ul className={`divide-y divide-line overflow-hidden ${panel}`}>
      {rows.map(({ s, times }) => {
        const view = submissionView(s)
        return (
          <li key={s.id}>
            <Link to={view.to} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-surface-2 sm:px-5">
              <span className={`size-2 shrink-0 rounded-full ${verdictDot[s.status] || 'bg-line-strong'}`} aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-fg">
                  {view.title}{times > 1 && <span className={`ml-1.5 text-xs font-normal text-fg-subtle ${mono}`}>×{times}</span>}
                </span>
                <span className="block text-xs text-fg-subtle">{s.status}</span>
              </span>
              {view.html
                ? <span className="rounded-full border border-line px-2 py-px text-xs text-fg-muted max-sm:hidden">{view.label}</span>
                : <span className="max-sm:hidden"><DifficultyBadge level={view.difficulty} /></span>}
              <time dateTime={s.createdAt} title={new Date(s.createdAt).toLocaleString()} className="w-20 shrink-0 text-right text-xs text-fg-subtle">{timeAgo(s.createdAt)}</time>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

export default function Dashboard() {
  const { user } = useAuth()
  const [showDemoGuide, setShowDemoGuide] = useState(true)
  const [goal, setGoal] = useState(readGoal)
  const { data, loading, error } = useAsync(fetchOverview, 'overview')
  const subs = useAsync(() => fetchSubmissions(8), 'recent-submissions-8')
  // Rank and activity are extras: the dashboard renders without them while they load or if they fail.
  const board = useAsync(() => fetchLeaderboard({ page: 1, limit: 3 }), 'dashboard-league')
  const activity = useAsync(fetchSubmissionActivity, 'profile-submission-activity')

  if (loading) return <LoadingBlock />
  if (error) return <ErrorBlock message={error} />

  // Resume the language you were last in the middle of; otherwise the first one with a question left.
  const candidates = LANGUAGES.map((l) => data[l.id].continueTask).filter(Boolean)
  const continueTask = candidates.find((task) => task.attempted) ?? candidates[0] ?? null
  const totals = LANGUAGES.reduce((sum, l) => ({ completed: sum.completed + data[l.id].completed, total: sum.total + data[l.id].total }), { completed: 0, total: 0 })
  const points = user.points ?? 0
  const level = user.level ?? 1
  const toNextLevel = PER_LEVEL - (points % PER_LEVEL)
  const me = board.data?.me
  const streak = activity.data ? getStreak(activity.data.asOf, activity.data.activity) : null
  const weekCount = activity.data
    ? activity.data.activity.filter((d) => Date.parse(`${activity.data.asOf}T00:00:00Z`) - Date.parse(`${d.date}T00:00:00Z`) < 7 * 86400000).reduce((n, d) => n + d.count, 0)
    : null
  const firstName = user.name?.trim().split(/\s+/)[0] || 'Learner'
  const pickGoal = (value) => { setGoal(value); saveGoal(value) }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {user.isDemo && showDemoGuide && (
        <aside className="flex items-center justify-between gap-4 rounded-xl border border-line bg-surface-2 px-4 py-2.5 text-[13px] text-fg-muted">
          <p><strong className="font-medium text-fg">Private demo</strong> · 10 C questions · progress is cleared after 24 hours</p>
          <button type="button" onClick={() => setShowDemoGuide(false)} className="shrink-0 transition-colors hover:text-fg" aria-label="Dismiss demo notice">Dismiss</button>
        </aside>
      )}

      <Hero
        firstName={firstName}
        continueTask={continueTask}
        streak={streak}
        goal={goal}
        onGoal={pickGoal}
        line={nudge({ streak, goal, toNextLevel, level, continueTask })}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Level" value={level} to="/profile">
          <div className="space-y-1.5">
            <Bar percent={points % PER_LEVEL} label="Progress to next level" />
            <p className={`truncate text-xs text-fg-subtle ${mono}`}>{toNextLevel} pts to level {level + 1}</p>
          </div>
        </StatTile>
        <StatTile
          label="Rank"
          value={me ? `#${me.rank}` : '–'}
          detail={me ? `of ${board.data.overall} students` : board.data ? 'Admins are not ranked' : ' '}
          to="/leaderboard"
        />
        <StatTile label="Solved" value={totals.completed} detail={`of ${totals.total} questions`} />
        <StatTile label="This week" value={weekCount ?? '–'} detail={weekCount === null ? ' ' : weekCount === 1 ? 'submission' : 'submissions'} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_21rem] lg:items-start">
        <div className="min-w-0 space-y-6">
          <section data-tour="dash-paths" className="space-y-3">
            <SectionHeading>Learning paths</SectionHeading>
            <div className="stagger grid gap-3 sm:grid-cols-3">
              {LANGUAGES.map((l, i) => <PathCard key={l.id} language={l} index={i} state={data[l.id]} />)}
            </div>
          </section>

          <section data-tour="dash-recent" className="space-y-3">
            <SectionHeading action={viewAll('/submissions')}>Recent activity</SectionHeading>
            {subs.loading ? (
              <div className="skeleton h-40 rounded-2xl" role="status" aria-label="Loading submissions" />
            ) : subs.error ? (
              <ErrorBlock message={subs.error} />
            ) : !subs.data?.length ? (
              <EmptyState title="No submissions yet" text="Solve your first question and it will show up here.">
                {continueTask && (
                  <Link to={taskPath(continueTask.language, continueTask.slug)} className={buttonClasses({ variant: 'secondary' })}>
                    Start with “{continueTask.title}” <ArrowRight className="size-4" aria-hidden="true" />
                  </Link>
                )}
              </EmptyState>
            ) : (
              <RecentList submissions={subs.data} />
            )}
          </section>

          <section aria-label="Shortcuts" className="space-y-3">
            <SectionHeading>Try something different</SectionHeading>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {SHORTCUTS.map(({ label, hint, to, icon: ShortcutIcon }) => (
                <li key={to}>
                  <Link to={to} className={`lift group flex h-full flex-col gap-3 p-4 hover:border-line-strong ${panel}`}>
                    <span className="grid size-9 place-items-center rounded-xl border border-line bg-surface-2 text-fg-muted transition-colors group-hover:text-fg">
                      <ShortcutIcon className="size-4" strokeWidth={1.75} aria-hidden="true" />
                    </span>
                    <span>
                      <span className="block text-[13.5px] font-medium text-fg">{label}</span>
                      <span className="block text-xs text-fg-subtle">{hint}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <aside aria-label="Progress" className="grid gap-6 max-lg:order-first md:max-lg:grid-cols-2 lg:block lg:space-y-6">
          {streak && <WeekCard activity={activity.data} streak={streak} />}
          <GoalsCard points={points} level={level} solved={totals.completed} streak={streak} />
          {board.data && <div className="md:max-lg:col-span-2"><LeagueCard board={board.data} /></div>}
          {!board.data && !board.loading && (
            <Link to="/leaderboard" className={`flex items-center gap-3 p-5 text-sm text-fg-muted hover:text-fg ${panel}`}>
              <Trophy className="size-4" aria-hidden="true" /> Open the leaderboard
            </Link>
          )}
        </aside>
      </div>
    </div>
  )
}

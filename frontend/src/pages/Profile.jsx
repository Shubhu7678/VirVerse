import { useState } from 'react'
import PlanBadge from '../components/PlanBadge'
import ShareProfileDialog from '../components/ShareProfileDialog'
import { Link } from 'react-router-dom'
import { ArrowRight, Camera, Settings as SettingsIcon, Share2 } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { fetchOverview } from '../api/tasks'
import { fetchSubmissionActivity, fetchSubmissions } from '../api/execute'
import useAsync from '../hooks/useAsync'
import { EmptyState, ErrorBlock } from '../components/States'
import Avatar from '../components/ui/Avatar'
import ProgressRing from '../components/ui/ProgressRing'
import ActivityHeatmap, { getActivitySummary } from '../components/ActivityHeatmap'
import { buttonClasses } from '../components/buttonStyles'
import { submissionView } from '../utils/submissionView'
import { getStreak } from '../utils/streak'

const LANGUAGES = [
  ['c', 'C programming'],
  ['javascript', 'JavaScript'],
  ['python', 'Python'],
]

const mono = 'font-mono tabular-nums'
const panel = 'rounded-2xl border border-line bg-surface'

// Dot colour per verdict; anything unlisted is neutral.
const verdictDot = {
  Accepted: 'bg-success',
  Completed: 'bg-success',
  'Wrong Answer': 'bg-danger',
  'Runtime Error': 'bg-danger',
  'Compilation Error': 'bg-warn',
  'Time Limit Exceeded': 'bg-warn',
}

// Milestones worked out from what you already have, so nothing needs to be stored. `have` and `goal` drive the hint.
function achievementsFor({ solved, languagesUsed, level, bestStreak, hasPhoto }) {
  return [
    { emoji: '🎯', title: 'First solve', hint: 'Solve a question', have: solved, goal: 1 },
    { emoji: '🚀', title: '10 solved', hint: 'Solve 10 questions', have: solved, goal: 10 },
    { emoji: '💯', title: '50 solved', hint: 'Solve 50 questions', have: solved, goal: 50 },
    { emoji: '🔥', title: '3-day streak', hint: 'Submit 3 days in a row', have: bestStreak, goal: 3 },
    { emoji: '⚡', title: '7-day streak', hint: 'Submit 7 days in a row', have: bestStreak, goal: 7 },
    { emoji: '🌍', title: 'Polyglot', hint: 'Solve in 2 languages', have: languagesUsed, goal: 2 },
    { emoji: '⭐', title: 'Level 5', hint: 'Reach level 5', have: level, goal: 5 },
    { emoji: '📸', title: 'Say cheese', hint: 'Add a profile photo', have: hasPhoto ? 1 : 0, goal: 1 },
  ]
}

function Tile({ emoji, label, value, detail }) {
  return (
    <div className="rounded-xl border border-line bg-surface-2 px-4 py-3.5">
      <p className="flex items-center gap-2 text-xs text-fg-subtle"><span aria-hidden="true">{emoji}</span> {label}</p>
      <p className={`mt-2 text-2xl font-semibold tracking-tighter text-fg ${mono}`}>{value}</p>
      <p className="mt-0.5 min-h-4 truncate text-xs text-fg-subtle">{detail}</p>
    </div>
  )
}

function Achievements({ items }) {
  const unlocked = items.filter((item) => item.have >= item.goal).length
  const next = items.find((item) => item.have < item.goal)
  return (
    <section aria-label="Achievements" className={`p-5 ${panel}`}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-sm font-medium text-fg">Achievements</h2>
        <span className={`text-xs text-fg-subtle ${mono}`}>{unlocked} of {items.length}</span>
      </div>
      <ul className="mt-4 grid grid-cols-4 gap-2.5">
        {items.map((item) => {
          const done = item.have >= item.goal
          return (
            <li key={item.title} title={done ? item.title : `${item.hint} (${Math.min(item.have, item.goal)}/${item.goal})`}>
              <div className={`grid aspect-square place-items-center rounded-xl border text-2xl transition-colors ${done ? 'border-line-strong bg-surface-2' : 'border-dashed border-line opacity-60'}`}>
                <span className={done ? '' : 'opacity-40 grayscale'} aria-hidden="true">{item.emoji}</span>
                <span className="sr-only">{item.title}: {done ? 'unlocked' : item.hint}</span>
              </div>
            </li>
          )
        })}
      </ul>
      <p className="mt-4 text-xs text-fg-muted">
        {next ? (
          <>Next: <span className="font-medium text-fg">{next.emoji} {next.title}</span> · {next.hint} <span className={`text-fg-subtle ${mono}`}>({next.have}/{next.goal})</span></>
        ) : (
          '🎉 You have unlocked every achievement.'
        )}
      </p>
    </section>
  )
}

function LanguageProgress({ data, loading }) {
  return (
    <section aria-label="Progress by language" className={`p-5 ${panel}`}>
      <h2 className="text-sm font-medium text-fg">Progress by language</h2>
      <ul className="mt-4 space-y-4">
        {LANGUAGES.map(([key, label]) => {
          const state = data?.[key]
          const percent = state?.percent ?? 0
          return (
            <li key={key}>
              <div className="flex items-baseline justify-between gap-3 text-[13px]">
                <span className="font-medium text-fg">{label}</span>
                <span className={`text-xs text-fg-subtle ${mono}`}>{state ? `${state.completed}/${state.total}` : loading ? '…' : '–'}</span>
              </div>
              <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-label={`${label} progress`} className="mt-2 h-1.5 overflow-hidden rounded-full bg-inset">
                <div className="h-full rounded-full bg-fg transition-[width] duration-700" style={{ width: `${percent}%` }} />
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function RecentSubmissions({ data, loading, error }) {
  return (
    <section aria-label="Recent submissions" className="min-w-0">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-medium text-fg"><span aria-hidden="true">🕘</span> Recent submissions</h2>
        <Link to="/submissions" className="inline-flex items-center gap-1 text-[13px] text-fg-muted transition-colors hover:text-fg">
          View all <ArrowRight className="size-3.5" aria-hidden="true" />
        </Link>
      </div>
      <div className="mt-3">
        {loading ? (
          <div className="skeleton h-48 rounded-2xl" role="status" aria-label="Loading recent submissions" />
        ) : error ? (
          <ErrorBlock message={error} />
        ) : !data?.length ? (
          <EmptyState title="No submissions yet" text="Solve a question and your latest attempts will show up here.">
            <Link to="/tasks" className={buttonClasses({ variant: 'secondary' })}>
              Browse questions <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </EmptyState>
        ) : (
          <ul className="space-y-2">
            {data.map((s) => {
              const view = submissionView(s)
              return (
                <li key={s.id} className="flex items-center gap-3 rounded-xl border border-line bg-surface px-4 py-2.5 transition-colors hover:border-line-strong hover:bg-surface-2">
                  <span className={`size-2 shrink-0 rounded-full ${verdictDot[s.status] || 'bg-line-strong'}`} aria-hidden="true" />
                  <Link to={view.to} className="min-w-0 flex-1 truncate text-sm font-medium text-fg hover:underline">
                    {view.title}
                  </Link>
                  <span className="hidden shrink-0 text-xs text-fg-muted sm:inline">{s.status}</span>
                  <time dateTime={s.createdAt} className={`shrink-0 text-xs text-fg-subtle ${mono}`}>
                    {new Date(s.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                  </time>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </section>
  )
}

function AccessCard({ unlocked, pro }) {
  return (
    <section data-tour="profile-access" aria-label="Your access" className={`overflow-hidden ${panel}`}>
      <h2 className="px-5 pt-5 pb-3 text-sm font-medium text-fg">Your access</h2>
      <div className="divide-y divide-line border-t border-line">
        {LANGUAGES.map(([key, label]) => {
          const on = unlocked.includes(key)
          return (
            <div key={key} className="flex items-center justify-between gap-3 px-5 py-3">
              <span className="text-[13px] font-medium text-fg">{label}</span>
              <span className="inline-flex items-center gap-2 text-xs font-medium text-fg-muted">
                <span className={`size-1.5 rounded-full ${on ? 'bg-success' : 'bg-line-strong'}`} aria-hidden="true" />
                {on ? 'Fully unlocked' : pro.includes(key) ? 'Pro · first 50' : 'First 10 free'}
              </span>
            </div>
          )
        })}
      </div>
      <p className="border-t border-line px-5 py-3 text-xs text-fg-subtle">Your admin can upgrade a language to Pro (50 questions) or unlock all of it.</p>
    </section>
  )
}

export default function Profile() {
  const { user } = useAuth()
  const [sharing, setSharingOpen] = useState(false)
  const learner = !user?.isAdmin
  const overview = useAsync(learner ? fetchOverview : () => Promise.resolve(null), learner ? 'overview' : 'profile-no-progress')
  const activityState = useAsync(fetchSubmissionActivity, 'profile-submission-activity')
  const submissionsState = useAsync(() => fetchSubmissions(5), 'recent-submissions-5')

  const name = user?.name?.trim() || 'Learner'
  const joinedDate = user?.createdAt ? new Date(user.createdAt) : null
  const joined = joinedDate && !Number.isNaN(joinedDate.getTime()) ? joinedDate.toLocaleDateString(undefined, { dateStyle: 'long' }) : null
  const roleLabel = user?.isAdmin ? 'Admin' : user?.isDemo ? 'Demo' : 'Student'
  const points = user?.points ?? 0
  const level = user?.level ?? 1
  const toNext = points % 100
  const data = overview.data
  const solved = data ? LANGUAGES.reduce((sum, [key]) => sum + (data[key]?.completed ?? 0), 0) : null
  const languagesUsed = data ? LANGUAGES.filter(([key]) => (data[key]?.completed ?? 0) > 0).length : 0
  const activity = activityState.data
  const summary = activity ? getActivitySummary(activity.asOf, activity.activity) : null
  const streak = activity ? getStreak(activity.asOf, activity.activity) : null
  const achievements = achievementsFor({
    solved: solved ?? 0,
    languagesUsed,
    level,
    bestStreak: streak ? Math.max(streak.longest, streak.current) : 0,
    hasPhoto: Boolean(user?.avatarUrl),
  })

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {sharing && <ShareProfileDialog onClose={() => setSharingOpen(false)} />}
      <section aria-label="Account" className={`overflow-hidden ${panel}`}>
        <div className="flex flex-col gap-6 p-5 sm:p-6 md:flex-row md:items-center">
          <div className="flex items-center gap-5">
            <div className="relative shrink-0">
              {user?.isAdmin || user?.isDemo ? (
                <Avatar name={name} src={user?.avatarUrl} className="size-24 text-3xl" />
              ) : (
                <ProgressRing percent={toNext} size={108} stroke={4} label="Progress to your next level">
                  <Avatar name={name} src={user?.avatarUrl} className="size-[92px] text-3xl" />
                </ProgressRing>
              )}
              {!user?.isDemo && (
                <Link
                  to="/settings/photo"
                  aria-label="Change your profile photo"
                  title="Change your profile photo"
                  className="absolute right-0 bottom-0 grid size-8 place-items-center rounded-full border border-line-strong bg-surface text-fg-muted shadow-sm transition-colors hover:text-fg"
                >
                  <Camera className="size-4" aria-hidden="true" />
                </Link>
              )}
            </div>
            <div className="min-w-0 md:hidden">
              <h1 className="break-words text-xl font-semibold tracking-tighter text-fg">{name} <PlanBadge tier={user?.tier} /></h1>
              <span className="mt-1 inline-block rounded-full border border-line px-2 py-px text-xs text-fg-muted">{roleLabel}</span>
            </div>
          </div>

          <div className="min-w-0 flex-1">
            <div className="hidden flex-wrap items-center gap-2 md:flex">
              <h2 className="break-words text-2xl font-semibold tracking-tighter text-fg">{name} <PlanBadge tier={user?.tier} /></h2>
              <span className="rounded-full border border-line px-2 py-px text-xs text-fg-muted">{roleLabel}</span>
            </div>
            <p className="break-all text-sm text-fg-muted md:mt-1">{user?.email}</p>
            {joined && <p className="mt-0.5 text-xs text-fg-subtle">Joined {joined}</p>}
            <div className="mt-4 flex flex-wrap gap-2">
              {!user?.isDemo && (
                <Link to="/settings/photo" className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-surface px-4 text-[13px] font-medium text-fg transition-colors hover:border-line-strong hover:bg-surface-2">
                  <Camera className="size-3.5" aria-hidden="true" /> Edit photo
                </Link>
              )}
              {learner && !user?.isDemo && (
                <button type="button" onClick={() => setSharingOpen(true)} className="inline-flex h-9 items-center gap-1.5 rounded-full border border-fg bg-fg px-4 text-[13px] font-medium text-bg transition-opacity hover:opacity-90">
                  <Share2 className="size-3.5" aria-hidden="true" /> {user?.shareSlug ? 'Share profile' : 'Share my profile'}
                </button>
              )}
              <Link to="/settings" className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-surface px-4 text-[13px] font-medium text-fg transition-colors hover:border-line-strong hover:bg-surface-2">
                <SettingsIcon className="size-3.5" aria-hidden="true" /> Settings
              </Link>
            </div>
          </div>

          {learner && (
            <div className="rounded-xl border border-line bg-surface-2 p-4 md:w-60 md:shrink-0">
              <div className="flex items-baseline justify-between">
                <p className="text-xs text-fg-subtle">Level</p>
                <p className={`text-xs text-fg-subtle ${mono}`}>{points} pts</p>
              </div>
              <p className={`mt-1 text-3xl font-semibold tracking-tighter text-fg ${mono}`}>{level}</p>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-inset" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={toNext} aria-label="Progress to next level">
                <div className="h-full rounded-full bg-fg transition-[width] duration-700" style={{ width: `${toNext}%` }} />
              </div>
              <p className={`mt-2 text-xs text-fg-subtle ${mono}`}>{100 - toNext} points to level {level + 1}</p>
            </div>
          )}
        </div>
      </section>

      <section aria-label="Your numbers" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {learner && <Tile emoji="✅" label="Solved" value={solved ?? '–'} detail="questions, all languages" />}
        {learner && <Tile emoji="🔥" label="Day streak" value={streak ? streak.current : '–'} detail={streak ? `Best ${Math.max(streak.longest, streak.current)} days` : ' '} />}
        <Tile emoji="📬" label="Submissions" value={summary ? summary.submissions : '–'} detail="In the last year" />
        <Tile emoji="📅" label="Active days" value={summary ? summary.activeDays : '–'} detail="In the last year" />
      </section>
      {learner && overview.error && <ErrorBlock message={overview.error} />}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <div className="min-w-0 space-y-6">
          {activityState.loading && <div className="skeleton h-52 rounded-2xl" role="status" aria-label="Loading your activity" />}
          {activityState.error && <ErrorBlock message={activityState.error} />}
          {activity && <ActivityHeatmap {...activity} />}
          <RecentSubmissions {...submissionsState} />
        </div>

        {learner && (
          <div className="grid gap-6 md:max-lg:grid-cols-2 lg:block lg:space-y-6">
            <Achievements items={achievements} />
            <LanguageProgress data={data} loading={overview.loading} />
            <div className="md:max-lg:col-span-2"><AccessCard unlocked={user?.unlockedLanguages ?? []} pro={user?.proLanguages ?? []} /></div>
          </div>
        )}
      </div>
    </div>
  )
}

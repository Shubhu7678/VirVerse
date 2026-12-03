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
import ActivityHeatmap from '../components/ActivityHeatmap'
import SolvedCard from '../components/profile/SolvedCard'
import BadgesCard, { badgesFor } from '../components/profile/BadgesCard'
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
  // The heatmap shows the past year, or a calendar year picked from the ones since you joined.
  const [year, setYear] = useState(null)
  const yearState = useAsync(() => (year ? fetchSubmissionActivity(year) : Promise.resolve(null)), `profile-activity-${year ?? 'past'}`)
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
  const streak = activity ? getStreak(activity.asOf, activity.activity) : null
  const thisYear = activity ? Number(activity.asOf.slice(0, 4)) : new Date().getUTCFullYear()
  const firstYear = Math.min(thisYear, joinedDate && !Number.isNaN(joinedDate.getTime()) ? joinedDate.getUTCFullYear() : thisYear)
  const years = Array.from({ length: thisYear - firstYear + 1 }, (_, i) => thisYear - i)
  const shownActivity = year ? yearState.data ?? (activity && { ...activity, activity: [] }) : activity
  const badges = badgesFor({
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
              {(user?.contestPoints ?? 0) > 0 && (
                <dl className="mt-3 space-y-1 border-t border-line pt-3 text-[11.5px] text-fg-muted" aria-label="Where your points come from">
                  <div className="flex justify-between gap-2"><dt>From questions &amp; lessons</dt><dd className={`text-fg ${mono}`}>{points - user.contestPoints}</dd></div>
                  <div className="flex justify-between gap-2"><dt>⚡ From daily contests</dt><dd className={`text-fg ${mono}`}>{user.contestPoints}</dd></div>
                </dl>
              )}
            </div>
          )}
        </div>
      </section>

      {learner && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
          <SolvedCard overview={data} loading={overview.loading} />
          <BadgesCard badges={badges} />
        </div>
      )}
      {learner && overview.error && <ErrorBlock message={overview.error} />}

      {activityState.loading && <div className="skeleton h-56 rounded-2xl" role="status" aria-label="Loading your activity" />}
      {activityState.error && <ErrorBlock message={activityState.error} />}
      {shownActivity && (
        <ActivityHeatmap {...shownActivity} year={year} years={years} onYear={setYear} current={streak?.current ?? null} loading={Boolean(year) && yearState.loading} />
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <div className="min-w-0 space-y-6">
          <RecentSubmissions {...submissionsState} />
        </div>

        {learner && (
          <div className="grid gap-6 md:max-lg:grid-cols-2 lg:block lg:space-y-6">
            <LanguageProgress data={data} loading={overview.loading} />
            <div className="md:max-lg:col-span-2"><AccessCard unlocked={user?.unlockedLanguages ?? []} pro={user?.proLanguages ?? []} /></div>
          </div>
        )}
      </div>
    </div>
  )
}

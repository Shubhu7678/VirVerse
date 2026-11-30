import { Link, Navigate, useParams } from 'react-router-dom'
import { ArrowLeft, MessageCircle } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { fetchPublicProfile } from '../api/users'
import useAsync from '../hooks/useAsync'
import { LoadingBlock, ErrorBlock } from '../components/States'
import Avatar from '../components/ui/Avatar'
import PlanBadge from '../components/PlanBadge'
import ProgressRing from '../components/ui/ProgressRing'
import ActivityHeatmap from '../components/ActivityHeatmap'
import ProgressBar from '../components/ProgressBar'
import { getStreak } from '../utils/streak'
import { timeAgo } from '../utils/timeAgo'
import { MEDALS, titleOf } from '../utils/levels'
import { buttonClasses } from '../components/buttonStyles'

const mono = 'font-mono tabular-nums'
const panel = 'rounded-2xl border border-line bg-surface'
const LANGUAGE_NAMES = { c: ['🅲', 'C'], javascript: ['🟨', 'JavaScript'], python: ['🐍', 'Python'], html: ['🌐', 'HTML'] }

// Milestones everyone can see; the ones not earned yet stay faded, so there is always something to chase.
function milestones({ streak, activeDays, level, top, tier }) {
  return [
    { id: 's3', emoji: '🔥', name: '3-day streak', done: streak.longest >= 3 },
    { id: 's7', emoji: '🔥', name: '7-day streak', done: streak.longest >= 7 },
    { id: 's30', emoji: '🔥', name: '30-day streak', done: streak.longest >= 30 },
    { id: 'd10', emoji: '📅', name: '10 active days', done: activeDays >= 10 },
    { id: 'd50', emoji: '📅', name: '50 active days', done: activeDays >= 50 },
    { id: 'l5', emoji: '⚡', name: 'Level 5', done: level >= 5 },
    { id: 'top', emoji: '🏅', name: 'Top 10%', done: top <= 10 },
    { id: 'pro', emoji: '💎', name: 'Member', done: tier !== 'free' },
  ]
}

function Stat({ label, value, hint }) {
  return (
    <div className={`${panel} px-5 py-4`}>
      <p className="text-xs text-fg-subtle">{label}</p>
      <p className={`mt-1.5 text-3xl font-semibold tracking-tight text-fg ${mono}`}>{value}</p>
      <p className="mt-0.5 min-h-4 text-xs text-fg-subtle">{hint}</p>
    </div>
  )
}

/** Another student's public profile. It shows what the leaderboard already shows, nothing private. */
export default function PublicProfile() {
  const { id } = useParams()
  const { user } = useAuth()
  const { data, loading, error } = useAsync(() => fetchPublicProfile(id), `public-profile-${id}`)
  const p = data?.profile

  if (String(user?.id) === String(id)) return <Navigate to="/profile" replace />

  const back = (
    <Link to="/leaderboard" className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-surface px-4 text-[13px] font-medium text-fg-muted transition-colors hover:border-line-strong hover:text-fg">
      <ArrowLeft className="size-3.5" aria-hidden="true" /> Leaderboard
    </Link>
  )
  if (loading) return <div className="mx-auto max-w-3xl space-y-5">{back}<LoadingBlock label="Loading profile…" /></div>
  if (error || !p) return <div className="mx-auto max-w-3xl space-y-5">{back}<ErrorBlock message={error || 'This profile is not available.'} /></div>

  const [emoji, title] = titleOf(p.level)
  const [nextEmoji, nextTitle] = titleOf(p.level + 1)
  const toNext = p.points % 100
  const top = Math.max(Math.ceil((p.rank / p.overall) * 100), 1)
  const streak = getStreak(data.asOf, data.activity)
  const activeDays = data.activity.length
  const last30 = data.activity.filter((d) => d.date > new Date(Date.parse(`${data.asOf}T00:00:00Z`) - 30 * 86400000).toISOString().slice(0, 10)).length
  const badges = milestones({ streak, activeDays, level: p.level, top, tier: p.tier })

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      {back}

      <section aria-label={`${p.name}'s profile`} className={`${panel} p-6 sm:p-8`}>
        <div className="flex flex-col items-center gap-5 text-center sm:flex-row sm:text-left">
          <ProgressRing percent={toNext} size={116} stroke={4} label={`${p.name} progress to the next level`}>
            <Avatar name={p.name} src={p.avatarUrl} className="size-24 text-3xl" />
          </ProgressRing>
          <div className="min-w-0 flex-1">
            <h1 className="flex flex-wrap items-center justify-center gap-2 text-2xl font-semibold tracking-tight text-fg sm:justify-start sm:text-3xl">
              <span className="break-words">{p.name}</span>
              <PlanBadge tier={p.tier} />
            </h1>
            <p className="mt-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 text-sm text-fg-muted sm:justify-start">
              <span className="inline-flex items-center gap-1 rounded-full border border-line bg-inset px-2.5 py-0.5 text-xs"><span aria-hidden="true">{emoji}</span>{title} <span className={mono}>· Lv {p.level}</span></span>
              <span className="inline-flex items-center gap-1.5 text-xs">
                <span className={`size-2 rounded-full ${p.online ? 'bg-success' : 'bg-line-strong'}`} aria-hidden="true" />
                {p.online ? 'Online now' : p.lastActiveAt ? `Seen ${timeAgo(p.lastActiveAt)}` : 'Offline'}
              </span>
              <span className="text-xs text-fg-subtle">Joined {new Date(p.joinedAt).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</span>
            </p>
            {p.languages.length > 0 && (
              <p className="mt-3 flex flex-wrap items-center justify-center gap-1.5 sm:justify-start" aria-label="Practises">
                {p.languages.map((l) => (
                  <span key={l} className="inline-flex items-center gap-1 rounded-full border border-line px-2.5 py-0.5 text-xs text-fg-muted"><span aria-hidden="true">{LANGUAGE_NAMES[l]?.[0]}</span>{LANGUAGE_NAMES[l]?.[1] ?? l}</span>
                ))}
              </p>
            )}
          </div>
          <Link to="/chat" className={buttonClasses({ variant: 'secondary', className: 'rounded-full' })}>
            <MessageCircle className="size-4" aria-hidden="true" /> Say hi in chat
          </Link>
        </div>
      </section>

      <div className="grid grid-cols-3 gap-3">
        <Stat label="Rank" value={MEDALS[p.rank] ?? `#${p.rank}`} hint={`of ${p.overall}`} />
        <Stat label="Points" value={p.points} hint="all time" />
        <Stat label="Level" value={p.level} hint={`top ${top}%`} />
      </div>

      <section aria-label="Next level" className={`${panel} p-5`}>
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-sm font-medium text-fg">Next up: <span aria-hidden="true">{nextEmoji}</span> {nextTitle} <span className={`font-normal text-fg-subtle ${mono}`}>· Lv {p.level + 1}</span></h2>
          <span className={`text-xs text-fg-subtle ${mono}`}>{toNext} / 100 pts</span>
        </div>
        <div className="mt-3"><ProgressBar percent={toNext} label={`${p.name} progress to level ${p.level + 1}`} /></div>
      </section>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Current streak" value={<>{streak.current}<span className="ml-1 text-xl" aria-hidden="true">🔥</span></>} hint={streak.current === 1 ? 'day' : 'days'} />
        <Stat label="Best streak" value={streak.longest} hint={streak.longest === 1 ? 'day' : 'days'} />
        <Stat label="Active days" value={activeDays} hint="in the last year" />
        <Stat label="Last 30 days" value={last30} hint="days active" />
      </div>

      <ActivityHeatmap asOf={data.asOf} activity={data.activity} variant="public" />

      <section aria-label="Milestones" className={`${panel} p-5`}>
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-sm font-medium text-fg">Milestones</h2>
          <span className={`text-xs text-fg-subtle ${mono}`}>{badges.filter((b) => b.done).length} / {badges.length}</span>
        </div>
        <ul className="mt-3 flex flex-wrap gap-2">
          {badges.map((b) => (
            <li key={b.id} title={b.done ? 'Earned' : 'Not yet'} className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13px] ${b.done ? 'border-line-strong bg-surface-2 text-fg' : 'border-line text-fg-subtle opacity-50 grayscale'}`}>
              <span aria-hidden="true">{b.emoji}</span>{b.name}
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

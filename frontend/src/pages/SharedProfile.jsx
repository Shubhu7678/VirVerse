import { useEffect } from 'react'
import { Link, useParams } from 'react-router-dom'
import { fetchSharedProfile } from '../api/share'
import useAsync from '../hooks/useAsync'
import { LoadingBlock } from '../components/States'
import Avatar from '../components/ui/Avatar'
import PlanBadge from '../components/PlanBadge'
import ProgressRing from '../components/ui/ProgressRing'
import ProgressBar from '../components/ProgressBar'
import ActivityHeatmap from '../components/ActivityHeatmap'
import { getStreak } from '../utils/streak'
import { MEDALS, titleOf } from '../utils/levels'

const mono = 'font-mono tabular-nums'
const panel = 'rounded-2xl border border-line bg-surface'
const LANGUAGE_NAMES = { c: ['🅲', 'C programming'], javascript: ['🟨', 'JavaScript'], python: ['🐍', 'Python'] }

function Stat({ label, value, hint }) {
  return (
    <div className={`${panel} px-5 py-4`}>
      <p className="text-xs text-fg-subtle">{label}</p>
      <p className={`mt-1.5 text-3xl font-semibold tracking-tight text-fg ${mono}`}>{value}</p>
      <p className="mt-0.5 min-h-4 text-xs text-fg-subtle">{hint}</p>
    </div>
  )
}

function LanguageCard({ lang }) {
  const [emoji, name] = LANGUAGE_NAMES[lang.language]
  const started = lang.topics.filter((t) => t.solved > 0)
  return (
    <article className={`${panel} p-5 sm:p-6`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 text-base font-semibold text-fg"><span aria-hidden="true">{emoji}</span>{name}</h3>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-line-strong bg-surface-2 px-3 py-1 text-[13px] font-medium text-fg"><span aria-hidden="true">{lang.skill.emoji}</span>{lang.skill.label}</span>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
        <div>
          <p className={`text-3xl font-semibold tracking-tight text-fg ${mono}`}>{lang.solved}<span className="ml-1.5 font-sans text-sm font-normal tracking-normal text-fg-subtle">of {lang.total} questions solved</span></p>
          <div className="mt-3"><ProgressBar percent={lang.percent} label={`${name} progress`} /></div>
        </div>
        <p className="text-sm text-fg-muted"><span className={`font-semibold text-fg ${mono}`}>{lang.topicsDone}</span> of {lang.topicsTotal} topics finished</p>
      </div>

      <p className="mt-4 flex flex-wrap gap-2 text-xs text-fg-muted">
        {['Easy', 'Medium', 'Hard'].map((d) => (
          <span key={d} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-inset px-2.5 py-1">{d} <span className={`font-semibold text-fg ${mono}`}>{lang.byDifficulty[d]}</span></span>
        ))}
      </p>

      {started.length > 0 && (
        <ul className="mt-5 divide-y divide-line border-t border-line">
          {started.map((t) => (
            <li key={t.category} className="flex items-center gap-3 py-2.5 text-sm">
              <span className="min-w-0 flex-1 truncate text-fg">{t.name}</span>
              <span role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={t.percent} aria-label={`${t.name} progress`} className="hidden h-1.5 w-28 overflow-hidden rounded-full bg-inset sm:block"><span className={`block h-full rounded-full ${t.percent >= 100 ? 'bg-success' : 'bg-fg'}`} style={{ width: `${t.percent}%` }} /></span>
              <span className={`w-14 text-right text-xs ${t.solved >= t.total ? 'font-semibold text-fg' : 'text-fg-subtle'} ${mono}`}>{t.solved >= t.total ? 'Done ✓' : `${t.solved}/${t.total}`}</span>
            </li>
          ))}
        </ul>
      )}
    </article>
  )
}

/** A student's shareable page. Anyone with the link can open it, signed in or not. */
export default function SharedProfile() {
  const { slug } = useParams()
  const { data, loading, error } = useAsync(() => fetchSharedProfile(slug), `shared-profile-${slug}`)
  const p = data?.profile

  useEffect(() => {
    // A shared link is for the people it was sent to, not for search engines.
    const meta = document.createElement('meta')
    meta.name = 'robots'
    meta.content = 'noindex'
    document.head.appendChild(meta)
    if (p) document.title = `${p.name} on VirVerse`
    return () => meta.remove()
  }, [p])

  const header = (
    <header className="border-b border-line">
      <div className="mx-auto flex h-14 max-w-4xl items-center justify-between gap-3 px-4">
        <Link to="/" className="flex items-center gap-2" aria-label="VirVerse home"><img src="/brand-mark.svg" alt="" className="size-7 rounded-lg" /><span className="text-base font-bold tracking-tight text-fg">VirVerse</span></Link>
        <Link to="/signup" className="inline-flex h-9 items-center rounded-full bg-cta px-4 text-[13px] font-medium text-cta-fg transition-colors hover:bg-cta-hover">Start learning free</Link>
      </div>
    </header>
  )

  if (loading) return <div className="min-h-screen bg-bg">{header}<div className="mx-auto max-w-4xl p-4"><LoadingBlock label="Loading profile…" /></div></div>
  if (error || !p) {
    return (
      <div className="min-h-screen bg-bg">
        {header}
        <div className="mx-auto max-w-md px-4 py-24 text-center">
          <p className="text-4xl" aria-hidden="true">🔒</p>
          <h1 className="mt-4 text-xl font-semibold text-fg">This profile is not shared</h1>
          <p className="mt-2 text-sm text-fg-muted">The link may be wrong, or the person turned sharing off.</p>
          <Link to="/" className="mt-6 inline-flex h-10 items-center rounded-full border border-line-strong px-5 text-sm font-medium text-fg hover:bg-surface-2">Go to VirVerse</Link>
        </div>
      </div>
    )
  }

  const [emoji, title] = titleOf(p.level)
  const streak = getStreak(data.asOf, data.activity)
  const topicsDone = p.languages.reduce((n, l) => n + l.topicsDone, 0)
  const top = Math.max(Math.ceil((p.rank / p.overall) * 100), 1)

  return (
    <div className="min-h-screen bg-bg">
      {header}
      <main className="mx-auto max-w-4xl space-y-5 px-4 py-6 sm:py-8">
        <section aria-label={`${p.name}'s profile`} className={`${panel} p-6 sm:p-8`}>
          <div className="flex flex-col items-center gap-5 text-center sm:flex-row sm:text-left">
            <ProgressRing percent={p.points % 100} size={116} stroke={4} label="Progress to the next level">
              <Avatar name={p.name} src={p.avatarUrl} className="size-24 text-3xl" />
            </ProgressRing>
            <div className="min-w-0 flex-1">
              <h1 className="flex flex-wrap items-center justify-center gap-2 text-2xl font-semibold tracking-tight text-fg sm:justify-start sm:text-3xl"><span className="break-words">{p.name}</span><PlanBadge tier={p.tier} /></h1>
              <p className="mt-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 text-sm text-fg-muted sm:justify-start">
                <span className="inline-flex items-center gap-1 rounded-full border border-line bg-inset px-2.5 py-0.5 text-xs"><span aria-hidden="true">{emoji}</span>{title} <span className={mono}>· Lv {p.level}</span></span>
                <span className="text-xs">{MEDALS[p.rank] ?? `#${p.rank}`} rank · top {top}% of {p.overall} learners</span>
                <span className="text-xs text-fg-subtle">Joined {new Date(p.joinedAt).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</span>
              </p>
            </div>
          </div>
        </section>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label="Questions solved" value={p.solved} hint="across all languages" />
          <Stat label="Topics finished" value={topicsDone} hint={`in ${p.languages.length} ${p.languages.length === 1 ? 'language' : 'languages'}`} />
          <Stat label="Points" value={p.points} hint={`Level ${p.level}`} />
          <Stat label="Best streak" value={<>{streak.longest}<span className="ml-1 text-xl" aria-hidden="true">🔥</span></>} hint={`${data.activity.length} active days this year`} />
        </div>

        {p.languages.length === 0 ? (
          <p className={`${panel} p-8 text-center text-sm text-fg-muted`}>{p.name} has just started. Solved questions will show up here.</p>
        ) : (
          <section aria-label="Skills by language" className="space-y-4">
            <h2 className="text-base font-semibold text-fg">What {p.name.split(' ')[0]} knows</h2>
            {p.languages.map((l) => <LanguageCard key={l.language} lang={l} />)}
          </section>
        )}

        <ActivityHeatmap asOf={data.asOf} activity={data.activity} variant="public" />

        <section className={`${panel} flex flex-col items-center gap-3 p-8 text-center`}>
          <h2 className="text-lg font-semibold text-fg">Learn to code the way {p.name.split(' ')[0]} does</h2>
          <p className="max-w-md text-sm text-fg-muted">Practice C, JavaScript and Python with real questions, a daily streak and a leaderboard. Free to start.</p>
          <Link to="/signup" className="inline-flex h-10 items-center rounded-full bg-cta px-6 text-sm font-medium text-cta-fg transition-colors hover:bg-cta-hover">Start learning free</Link>
        </section>
      </main>
    </div>
  )
}

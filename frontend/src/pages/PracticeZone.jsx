import { Link } from 'react-router-dom'
import { ArrowRight, Check, Lock } from 'lucide-react'
import { fetchPracticeOverview } from '../api/practice'
import useAsync from '../hooks/useAsync'
import { LoadingBlock, ErrorBlock } from '../components/States'
import ProgressRing from '../components/ui/ProgressRing'
import { buttonClasses } from '../components/buttonStyles'
import { PRACTICE_LANGUAGES, zonePath } from '../utils/practiceLanguages'

const mono = 'font-mono tabular-nums'
const TYPE_LABEL = { mcq: 'Pick one', tf: 'True / false', blank: 'Fill in', output: 'Predict output' }

// Open sections are links. Locked ones stay on the page, dimmed, and cannot be opened.
function CardLink({ section, language, children }) {
  if (section.locked) {
    return <div aria-disabled="true" className="block h-full cursor-not-allowed rounded-2xl border border-line bg-surface p-4 opacity-60">{children}</div>
  }
  return <Link to={zonePath(language, section.slug)} className="press group block h-full rounded-2xl border border-line bg-surface p-4 transition-colors hover:border-line-strong hover:bg-surface-2">{children}</Link>
}

export default function PracticeZone({ language = 'c' }) {
  const { label } = PRACTICE_LANGUAGES[language]
  const { data, loading, error } = useAsync(() => fetchPracticeOverview(language), `practice-${language}`)
  if (loading) return <LoadingBlock label="Opening the Quiz Zone…" />
  if (error) return <ErrorBlock message={error} />

  const { sections, total, openTotal, done, pointsEach, sectionBonus } = data
  const percent = openTotal ? Math.round((done / openTotal) * 100) : 0
  const next = sections.find((s) => !s.locked && s.done < s.total)
  const hasLocked = sections.some((s) => s.locked)

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header className="flex flex-col gap-5 rounded-2xl border border-line bg-surface p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="flex items-center gap-4">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl border border-line bg-surface-2 text-2xl" aria-hidden="true">🎯</span>
          <div className="min-w-0">
            <h2 className="text-xl font-semibold tracking-tighter text-fg sm:text-2xl">{label} quiz zone</h2>
            <p className="mt-0.5 text-sm text-fg-muted">{total} quick questions for beginners. No coding needed, just think and tap. Each right answer earns {pointsEach} points, and finishing a whole section gives a {sectionBonus}-point bonus.</p>
          </div>
        </div>
        <div className="flex items-center gap-4 sm:flex-col sm:items-end sm:gap-2">
          <ProgressRing percent={percent} size={52} label={`${percent}% of the quiz zone done`}>
            <span className={`text-[11px] font-medium text-fg ${mono}`}>{percent}%</span>
          </ProgressRing>
          <p className={`text-xs text-fg-subtle ${mono}`}>{done}/{openTotal} done</p>
        </div>
      </header>

      {hasLocked && (
        <p className="flex items-start gap-2.5 rounded-2xl border border-line bg-surface px-4 py-3 text-[13px] text-fg-muted">
          <Lock className="mt-0.5 size-3.5 shrink-0 text-fg-subtle" aria-hidden="true" />
          <span>The first {openTotal} questions are free. Ask your admin to unlock the rest of the {total}.</span>
        </p>
      )}

      {next && (
        <Link to={zonePath(language, next.slug)} className={buttonClasses({ size: 'lg', className: 'w-full sm:w-auto' })}>
          {done === 0 ? 'Start' : 'Continue'} with {next.title} <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      )}

      <ol className="stagger grid gap-3 sm:grid-cols-2">
        {sections.map((s, i) => {
          const complete = s.done === s.total
          return (
            <li key={s.slug}>
              <CardLink section={s} language={language}>
                <div className="flex items-start gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-line bg-surface-2 text-xl" aria-hidden="true">{s.emoji}</span>
                  <div className="min-w-0 flex-1">
                    <p className={`text-xs text-fg-subtle ${mono}`}>Section {String(i + 1).padStart(2, '0')}</p>
                    <h3 className="mt-0.5 text-[15px] font-semibold tracking-tight text-fg">{s.title}</h3>
                    <p className="mt-0.5 text-[13px] text-fg-muted">{s.blurb}</p>
                  </div>
                  {s.locked && <span className="grid size-6 shrink-0 place-items-center rounded-full border border-line text-fg-subtle" title="Locked. Ask your admin to unlock it."><Lock className="size-3" aria-hidden="true" /></span>}
                  {complete && <span className="grid size-6 shrink-0 place-items-center rounded-full bg-success text-white" title="Section complete"><Check className="size-3.5" aria-hidden="true" /></span>}
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {Object.keys(s.types).map((t) => (
                    <span key={t} className="rounded-full border border-line px-2 py-0.5 text-[11px] text-fg-subtle">{TYPE_LABEL[t]}</span>
                  ))}
                </div>
                {s.locked ? <p className="mt-3 text-xs text-fg-subtle">Locked. Ask your admin to unlock it.</p> : (
                <div className="mt-3 flex items-center gap-3">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuemin={0} aria-valuemax={s.total} aria-valuenow={s.done} aria-label={`${s.title} progress`}>
                    <div className="h-full rounded-full bg-fg transition-[width] duration-500" style={{ width: `${(s.done / s.total) * 100}%` }} />
                  </div>
                  <span className={`text-xs text-fg-subtle ${mono}`}>{s.done}/{s.total}</span>
                </div>
                )}
              </CardLink>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

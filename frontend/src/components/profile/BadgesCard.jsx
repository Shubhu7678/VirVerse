import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ArrowRight, Lock, X } from 'lucide-react'

const mono = 'font-mono tabular-nums'

// Milestones worked out from what you already have, so nothing needs to be stored. `have` and `goal` drive the hint;
// `hue` colours the medal.
export function badgesFor({ solved, languagesUsed, level, bestStreak, hasPhoto }) {
  return [
    { emoji: '🎯', title: 'First solve', hint: 'Solve a question', have: solved, goal: 1, hue: ['#4ade80', '#15803d'] },
    { emoji: '🚀', title: '10 solved', hint: 'Solve 10 questions', have: solved, goal: 10, hue: ['#60a5fa', '#1d4ed8'] },
    { emoji: '💯', title: '50 solved', hint: 'Solve 50 questions', have: solved, goal: 50, hue: ['#c084fc', '#7e22ce'] },
    { emoji: '🔥', title: '3-day streak', hint: 'Submit 3 days in a row', have: bestStreak, goal: 3, hue: ['#fb923c', '#c2410c'] },
    { emoji: '⚡', title: '7-day streak', hint: 'Submit 7 days in a row', have: bestStreak, goal: 7, hue: ['#facc15', '#a16207'] },
    { emoji: '🌍', title: 'Polyglot', hint: 'Solve in 2 languages', have: languagesUsed, goal: 2, hue: ['#2dd4bf', '#0f766e'] },
    { emoji: '⭐', title: 'Level 5', hint: 'Reach level 5', have: level, goal: 5, hue: ['#fde68a', '#b45309'] },
    { emoji: '📸', title: 'Say cheese', hint: 'Add a profile photo', have: hasPhoto ? 1 : 0, goal: 1, hue: ['#f472b6', '#be185d'] },
  ]
}

const HEX = 'M50 3 L91 26.5 L91 73.5 L50 97 L9 73.5 L9 26.5 Z'
const HEX_IN = 'M50 12 L83 31 L83 69 L50 88 L17 69 L17 31 Z'

/** A six-sided medal: coloured when earned, a grey outline with a lock when not. */
export function Medal({ badge, size = 64 }) {
  const id = useId()
  const earned = badge.have >= badge.goal
  return (
    <span className="relative inline-grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" className="absolute inset-0 size-full" aria-hidden="true">
        <defs>
          <linearGradient id={`m${id}`} x1="0" y1="0" x2="0.6" y2="1">
            <stop offset="0" stopColor={badge.hue[0]} />
            <stop offset="1" stopColor={badge.hue[1]} />
          </linearGradient>
        </defs>
        {earned ? (
          <>
            <path d={HEX} fill={`url(#m${id})`} />
            <path d={HEX_IN} fill="none" stroke="#ffffff" strokeOpacity="0.45" strokeWidth="2.5" />
            <path d="M50 3 L91 26.5 L50 50 L9 26.5 Z" fill="#ffffff" fillOpacity="0.12" />
          </>
        ) : (
          <path d={HEX} fill="var(--inset)" stroke="var(--line-strong)" strokeWidth="2" strokeDasharray="5 4" />
        )}
      </svg>
      <span className={`relative leading-none ${earned ? 'drop-shadow-[0_1px_1px_rgba(0,0,0,0.35)]' : 'opacity-35 grayscale'}`} style={{ fontSize: size * 0.4 }} aria-hidden="true">{badge.emoji}</span>
      {!earned && size >= 56 && (
        <span className="absolute right-0.5 bottom-1 grid size-5 place-items-center rounded-full border border-line bg-surface text-fg-subtle"><Lock className="size-2.5" aria-hidden="true" /></span>
      )}
    </span>
  )
}

function AllBadges({ badges, onClose }) {
  const closeRef = useRef(null)
  useEffect(() => {
    const before = document.activeElement
    closeRef.current?.focus()
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
      before?.focus?.()
    }
  }, [onClose])
  const earned = badges.filter((b) => b.have >= b.goal).length

  return createPortal(
    <div className="fixed inset-0 z-50 grid place-items-center p-4">
      <div className="animate-fade absolute inset-0 bg-black/60" onClick={onClose} aria-hidden="true" />
      <div role="dialog" aria-modal="true" aria-labelledby="all-badges-title" className="relative max-h-[85dvh] w-full max-w-xl overflow-auto rounded-2xl border border-line bg-surface shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-surface px-5 py-3.5">
          <div>
            <h2 id="all-badges-title" className="text-[15px] font-semibold text-fg">Badges</h2>
            <p className={`text-xs text-fg-subtle ${mono}`}>{earned} of {badges.length} earned</p>
          </div>
          <button ref={closeRef} type="button" onClick={onClose} aria-label="Close" className="grid size-8 place-items-center rounded-lg text-fg-muted hover:bg-surface-2 hover:text-fg"><X className="size-4" aria-hidden="true" /></button>
        </div>
        <ul className="grid grid-cols-2 gap-3 p-5 sm:grid-cols-4">
          {badges.map((b) => {
            const done = b.have >= b.goal
            const pct = Math.min(100, Math.round((b.have / b.goal) * 100))
            return (
              <li key={b.title} className={`flex flex-col items-center rounded-xl border p-3 text-center ${done ? 'border-line-strong bg-surface-2' : 'border-line'}`}>
                <Medal badge={b} size={60} />
                <p className={`mt-2 text-[12.5px] font-medium ${done ? 'text-fg' : 'text-fg-muted'}`}>{b.title}</p>
                <p className="mt-0.5 text-[11px] leading-snug text-fg-subtle">{done ? 'Earned' : b.hint}</p>
                {!done && (
                  <div className="mt-2 w-full">
                    <div className="h-1 overflow-hidden rounded-full bg-inset" role="progressbar" aria-valuemin={0} aria-valuemax={b.goal} aria-valuenow={Math.min(b.have, b.goal)} aria-label={`${b.title} progress`}>
                      <div className="h-full rounded-full bg-fg" style={{ width: `${pct}%` }} />
                    </div>
                    <p className={`mt-1 text-[10.5px] text-fg-subtle ${mono}`}>{Math.min(b.have, b.goal)}/{b.goal}</p>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      </div>
    </div>,
    document.body,
  )
}

/** How many badges you have, the best three, and the next one to go for. */
export default function BadgesCard({ badges }) {
  const [open, setOpen] = useState(false)
  const earned = badges.filter((b) => b.have >= b.goal)
  const next = badges
    .filter((b) => b.have < b.goal)
    .sort((a, b) => b.have / b.goal - a.have / a.goal)[0]
  // The three most advanced earned badges (later in the list is harder); before any, the first three to aim for.
  const showcase = earned.length ? earned.slice(-3).reverse() : badges.slice(0, 3)
  const pct = next ? Math.min(100, Math.round((next.have / next.goal) * 100)) : 100

  return (
    <section aria-label="Badges" className="flex flex-col rounded-2xl border border-line bg-surface p-5">
      {open && <AllBadges badges={badges} onClose={() => setOpen(false)} />}
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-medium text-fg">Badges</h2>
          <p className={`mt-0.5 text-[30px] leading-tight font-semibold tracking-tight text-fg ${mono}`}>{earned.length}<span className="text-[14px] font-normal text-fg-subtle">/{badges.length}</span></p>
        </div>
        <button type="button" onClick={() => setOpen(true)} aria-label="See all badges" title="See all badges" className="grid size-8 place-items-center rounded-lg text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg">
          <ArrowRight className="size-4.5" aria-hidden="true" />
        </button>
      </div>

      <button type="button" onClick={() => setOpen(true)} className="my-3 flex flex-1 items-center justify-center gap-4 rounded-xl py-2 transition-colors hover:bg-surface-2" aria-label="See all badges">
        {showcase.map((b, i) => (
          <span key={b.title} className={`transition-transform hover:-translate-y-0.5 ${i === 0 && earned.length ? 'scale-110' : ''}`} title={b.have >= b.goal ? b.title : `${b.hint} (${Math.min(b.have, b.goal)}/${b.goal})`}>
            <Medal badge={b} size={68} />
          </span>
        ))}
      </button>

      {next ? (
        <div>
          <div className="flex items-baseline justify-between gap-3 text-[12.5px]">
            <p className="min-w-0 truncate text-fg-muted">Next badge: <span className="font-medium text-fg">{next.title}</span> · {next.hint}</p>
            <span className={`shrink-0 text-[11.5px] text-fg-subtle ${mono}`}>{Math.min(next.have, next.goal)}/{next.goal}</span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-inset" role="progressbar" aria-valuemin={0} aria-valuemax={next.goal} aria-valuenow={Math.min(next.have, next.goal)} aria-label={`Progress to ${next.title}`}>
            <div className="h-full rounded-full bg-fg transition-[width] duration-700" style={{ width: `${pct}%` }} />
          </div>
        </div>
      ) : (
        <p className="text-[12.5px] text-fg-muted">🎉 You have earned every badge.</p>
      )}
    </section>
  )
}

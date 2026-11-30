import { useId } from 'react'

const BADGES = {
  pro: { label: 'Pro', title: 'Pro member' },
  plus: { label: 'Pro Plus', title: 'Pro Plus member' },
}

const SEAL = 'M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z'

/**
 * Pro is the familiar blue tick. Pro Plus is the same seal in gold with a soft glow and a small spark,
 * so it reads as the step above without needing a word.
 */
function Seal({ tier, className = 'size-[18px]' }) {
  const id = useId()
  const plus = tier === 'plus'
  return (
    <svg viewBox="0 0 24 24" className={className} style={plus ? { filter: 'drop-shadow(0 0 3px rgb(245 180 30 / 0.55))' } : undefined} aria-hidden="true">
      {plus && (
        <defs>
          <linearGradient id={id} x1="4" y1="3" x2="20" y2="21" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#fde68a" />
            <stop offset="0.5" stopColor="#f5b50f" />
            <stop offset="1" stopColor="#d97706" />
          </linearGradient>
        </defs>
      )}
      <path d={SEAL} fill={plus ? `url(#${id})` : '#1d9bf0'} />
      <path d="m9 12 2 2 4-4" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      {plus && <path d="M19.5 1.2l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z" fill="#fde68a" />}
    </svg>
  )
}

/**
 * The membership mark other students see next to a name. Free accounts show nothing.
 * `compact` is the seal alone (with a tooltip), for crowded lists; otherwise it carries the word too.
 */
export default function PlanBadge({ tier, className = '', compact = false }) {
  const badge = BADGES[tier]
  if (!badge) return null
  if (compact) {
    return (
      <span title={badge.title} className={`inline-flex shrink-0 items-center align-middle ${className}`}>
        <Seal tier={tier} />
        <span className="sr-only">{badge.label}</span>
      </span>
    )
  }
  const style = tier === 'plus' ? 'border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-300' : 'border-sky-500/40 bg-sky-500/10 text-sky-600 dark:text-sky-300'
  return (
    <span title={badge.title} className={`inline-flex shrink-0 items-center gap-1 rounded-full border py-0.5 pr-2.5 pl-1 align-middle text-[11px] font-medium leading-4 ${style} ${className}`}>
      <Seal tier={tier} className="size-4" />
      {badge.label}
    </span>
  )
}

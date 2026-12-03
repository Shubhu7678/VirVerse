import { useState } from 'react'
import { Check } from 'lucide-react'

const LEVELS = [
  ['Easy', 'Easy', 'var(--success)', 'text-success'],
  ['Medium', 'Med.', 'var(--warn)', 'text-warn'],
  ['Hard', 'Hard', 'var(--danger)', 'text-danger'],
]
const LANGS = [['all', 'All'], ['c', 'C'], ['javascript', 'JS'], ['python', 'Python']]
const mono = 'font-mono tabular-nums'

// The ring runs 270 degrees, from bottom left round the top to bottom right, like a speedometer.
const SWEEP = 270
const GAP = 7
const R = 74
const C = 90
const point = (deg) => {
  const rad = (deg * Math.PI) / 180
  return [C + R * Math.sin(rad), C - R * Math.cos(rad)]
}
const arc = (from, to) => {
  const [x1, y1] = point(from)
  const [x2, y2] = point(to)
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${R} ${R} 0 ${to - from > 180 ? 1 : 0} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`
}

/** Adds up `levels` ({ Easy: { solved, attempting, total }, … }) over the chosen languages. */
export function sumLevels(overview, language) {
  const keys = language === 'all' ? ['c', 'javascript', 'python'] : [language]
  return Object.fromEntries(LEVELS.map(([id]) => [id, keys.reduce((acc, k) => {
    const cell = overview?.[k]?.levels?.[id]
    return cell ? { solved: acc.solved + cell.solved, attempting: acc.attempting + cell.attempting, total: acc.total + cell.total } : acc
  }, { solved: 0, attempting: 0, total: 0 })]))
}

/** Questions solved out of all of them, split by level, with an Easy / Medium / Hard ring. */
export default function SolvedCard({ overview, loading }) {
  const [language, setLanguage] = useState('all')
  const [focus, setFocus] = useState(null)
  const levels = sumLevels(overview, language)
  const total = LEVELS.reduce((n, [id]) => n + levels[id].total, 0)
  const solved = LEVELS.reduce((n, [id]) => n + levels[id].solved, 0)
  const attempting = LEVELS.reduce((n, [id]) => n + levels[id].attempting, 0)

  // Each level gets a share of the ring as big as its share of all questions, then fills by how many are solved.
  const shown = LEVELS.filter(([id]) => levels[id].total > 0)
  const room = SWEEP - GAP * Math.max(0, shown.length - 1)
  let at = -SWEEP / 2
  const segments = shown.map(([id, , color]) => {
    const len = (levels[id].total / total) * room
    const seg = { id, color, from: at, to: at + len, fill: at + len * (levels[id].solved / levels[id].total) }
    at += len + GAP
    return seg
  })
  const centre = focus ? levels[focus] : null
  const focusLevel = focus && LEVELS.find(([id]) => id === focus)

  return (
    <section aria-label="Questions solved" className="rounded-2xl border border-line bg-surface p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-medium text-fg">Solved</h2>
        <div role="radiogroup" aria-label="Language" className="flex rounded-lg bg-inset p-0.5">
          {LANGS.map(([id, label]) => (
            <button key={id} type="button" role="radio" aria-checked={language === id} onClick={() => setLanguage(id)}
              className={`h-6.5 rounded-md px-2 text-[11.5px] font-medium transition-colors ${language === id ? 'bg-surface text-fg shadow-[0_0_0_1px_var(--line)]' : 'text-fg-muted hover:text-fg'}`}>
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-3 flex flex-col items-center gap-5 sm:flex-row sm:justify-center sm:gap-10 xl:gap-14">
        <div className="relative size-[190px] shrink-0">
          <svg viewBox="0 0 180 180" className="size-full" aria-hidden="true">
            {segments.length === 0 && <path d={arc(-SWEEP / 2, SWEEP / 2)} fill="none" stroke="var(--inset)" strokeWidth="7" strokeLinecap="round" />}
            {segments.map((s) => (
              <g key={s.id} className="transition-opacity" style={{ opacity: focus && focus !== s.id ? 0.35 : 1 }}>
                <path d={arc(s.from, s.to)} fill="none" stroke={s.color} strokeOpacity="0.2" strokeWidth="7" strokeLinecap="round" />
                {s.fill > s.from + 0.3 && <path d={arc(s.from, s.fill)} fill="none" stroke={s.color} strokeWidth="7" strokeLinecap="round" className="transition-all duration-700" />}
              </g>
            ))}
          </svg>
          <div className="absolute inset-0 grid place-items-center text-center">
            {loading && !overview ? <span className="skeleton h-10 w-24 rounded-lg" /> : (
              <div>
                <p className="leading-none">
                  <span className={`text-[34px] font-semibold tracking-tight text-fg ${mono}`}>{centre ? centre.solved : solved}</span>
                  <span className={`text-[14px] text-fg-subtle ${mono}`}>/{centre ? centre.total : total}</span>
                </p>
                <p className={`mt-1.5 inline-flex items-center gap-1 text-[12.5px] font-medium ${focusLevel ? focusLevel[3] : 'text-fg'}`}>
                  {focusLevel ? focusLevel[0] : <><Check className="size-3.5 text-success" strokeWidth={3} aria-hidden="true" />Solved</>}
                </p>
                <p className="mt-3 text-[11.5px] text-fg-subtle tabular-nums">{centre ? centre.attempting : attempting} attempting</p>
              </div>
            )}
          </div>
        </div>

        <ul className="grid w-full grid-cols-3 gap-2 sm:w-36 sm:grid-cols-1">
          {LEVELS.map(([id, label, , text]) => (
            <li key={id}>
              <button type="button" onMouseEnter={() => setFocus(id)} onMouseLeave={() => setFocus(null)} onFocus={() => setFocus(id)} onBlur={() => setFocus(null)}
                aria-label={`${id}: ${levels[id].solved} of ${levels[id].total} solved, ${levels[id].attempting} attempting`}
                className={`w-full rounded-xl px-3 py-2 text-center transition-colors ${focus === id ? 'bg-surface-2 shadow-[0_0_0_1px_var(--line-strong)]' : 'bg-inset hover:bg-surface-2'}`}>
                <span className={`block text-[12px] font-semibold ${text}`}>{label}</span>
                <span className={`block text-[13px] font-medium text-fg ${mono}`}>{levels[id].solved}<span className="text-fg-subtle">/{levels[id].total}</span></span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

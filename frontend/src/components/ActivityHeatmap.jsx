import { useEffect, useRef } from 'react'
import { ChevronDown, Info } from 'lucide-react'
import { getStreak } from '../utils/streak'
import { monthsOf } from '../utils/calendarMonths'

const mono = 'font-mono tabular-nums'
const panel = 'rounded-2xl border border-line bg-surface'

const dateKey = (date) => date.toISOString().slice(0, 10)
const utc = (key) => new Date(`${key}T00:00:00.000Z`)

export function getActivitySummary(asOf, activity) {
  const todayUtc = utc(asOf)
  const rangeStart = new Date(todayUtc)
  rangeStart.setUTCDate(rangeStart.getUTCDate() - 364)
  const startKey = dateKey(rangeStart)
  const endKey = dateKey(todayUtc)
  const recentActivity = activity.filter(({ date }) => date >= startKey && date <= endKey)

  return {
    submissions: recentActivity.reduce((total, { count }) => total + count, 0),
    activeDays: recentActivity.filter(({ count }) => count > 0).length,
  }
}

// Five steps of green, the theme's colour for "done", in light and dark.
const levelClass = (count) => {
  if (!count) return 'bg-inset'
  if (count === 1) return 'bg-success/30'
  if (count === 2) return 'bg-success/50'
  if (count <= 4) return 'bg-success/75'
  return 'bg-success'
}

/**
 * Submissions as a calendar grid, one block per month. Takes `{ asOf, activity }` from the activity endpoint.
 * On your own profile it can switch years (`years`, `year`, `onYear`) and shows your `current` streak.
 */
export default function ActivityHeatmap({ asOf, activity, variant = 'own', year = null, years = [], onYear, current = null, loading = false }) {
  // On someone else's profile only active or not is shown, never how many questions.
  const publicView = variant === 'public'
  // On a narrow screen the grid scrolls sideways: start at the latest days, not the oldest.
  const scrollRef = useRef(null)
  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollLeft = el.scrollWidth
  }, [year, asOf])
  const { months, startKey, endKey } = monthsOf(asOf, year)
  const inRange = activity.filter(({ date }) => date >= startKey && date <= endKey)
  const counts = new Map(inRange.map(({ date, count }) => [date, count]))
  const total = inRange.reduce((n, { count }) => n + count, 0)
  const activeDays = inRange.filter(({ count }) => count > 0).length
  const maxStreak = getStreak(asOf, inRange).longest
  const period = year ? `in ${year}` : 'in the past year'

  const formatDate = (date) => new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(date)
  const label = (count, date) => (publicView
    ? `${count ? 'Active' : 'No activity'} on ${formatDate(date)}`
    : `${count} ${count === 1 ? 'submission' : 'submissions'} on ${formatDate(date)}`)

  return (
    <section aria-label="Learning activity" className={`p-5 ${panel}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-1.5 text-[15px] text-fg-muted">
            {publicView
              ? <><span className={`text-xl font-semibold text-fg ${mono}`}>{activeDays}</span> active {activeDays === 1 ? 'day' : 'days'} {period}</>
              : <><span className={`text-xl font-semibold text-fg ${mono}`}>{total}</span> {total === 1 ? 'submission' : 'submissions'} {period}</>}
            <span title="Every Run-checked submit and finished HTML lesson counts, in UTC days." className="text-fg-subtle"><Info className="size-3.5" aria-hidden="true" /></span>
          </h2>
          {!publicView && (
            <dl className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1 text-[12.5px] text-fg-muted">
              <div className="flex gap-1.5"><dt>Active days:</dt><dd className={`font-semibold text-fg ${mono}`}>{activeDays}</dd></div>
              <div className="flex gap-1.5"><dt>Max streak:</dt><dd className={`font-semibold text-fg ${mono}`}>{maxStreak}</dd></div>
              {current !== null && <div className="flex gap-1.5"><dt>Current streak:</dt><dd className={`font-semibold ${current > 0 ? 'text-success' : 'text-fg'} ${mono}`}>{current > 0 ? `🔥 ${current}` : 0}</dd></div>}
            </dl>
          )}
        </div>
        {onYear && years.length > 0 && (
          <label className="relative">
            <span className="sr-only">Year</span>
            <select value={year ?? ''} onChange={(e) => onYear(e.target.value ? Number(e.target.value) : null)}
              className="h-8 cursor-pointer appearance-none rounded-lg border border-line bg-surface-2 pr-8 pl-3 text-[12.5px] font-medium text-fg transition-colors hover:border-line-strong">
              <option value="">Past year</option>
              {years.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
            <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 size-3.5 -translate-y-1/2 text-fg-subtle" aria-hidden="true" />
          </label>
        )}
      </div>

      <div ref={scrollRef} className={`mt-4 overflow-x-auto pb-1 transition-opacity ${loading ? 'opacity-50' : ''}`} role="region" aria-label={`Submission activity ${period}`} tabIndex={0}>
        <div className="flex min-w-max justify-between gap-2">
          {months.map((m, i) => (
            <div key={`${m.label}-${i}`} className="flex flex-col items-center gap-1.5">
              <div className="grid grid-flow-col grid-rows-7 gap-[3px]">
                {m.cells.map((cell, j) => {
                  if (!cell) return <span key={`b${j}`} className="size-[11px]" aria-hidden="true" />
                  const count = counts.get(cell.key) ?? 0
                  if (cell.future) return <span key={cell.key} className="size-[11px] rounded-[2.5px] bg-inset/50" aria-hidden="true" />
                  return (
                    <span key={cell.key} role="img" title={label(count, cell.date)} aria-label={label(count, cell.date)}
                      className={`size-[11px] rounded-[2.5px] ${levelClass(publicView && count ? 5 : count)} ${cell.key === asOf ? 'ring-1 ring-fg/60' : ''}`} />
                  )
                })}
              </div>
              <span className="h-4 text-[11.5px] text-fg-subtle">{m.label}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="mt-2 flex items-center justify-end gap-1.5 text-[11.5px] text-fg-subtle">
        <span className="mr-1">{publicView ? 'Inactive' : 'Less'}</span>
        {(publicView ? [0, 5] : [0, 1, 2, 3, 5]).map((count) => (
          <span key={count} aria-hidden="true" className={`size-[11px] rounded-[2.5px] ${levelClass(count)}`} />
        ))}
        <span className="ml-1">{publicView ? 'Active' : 'More'}</span>
      </div>
    </section>
  )
}

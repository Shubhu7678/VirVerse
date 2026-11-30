const mono = 'font-mono tabular-nums'
const panel = 'rounded-2xl border border-line bg-surface'

const dateKey = (date) => date.toISOString().slice(0, 10)

export function getActivitySummary(asOf, activity) {
  const todayUtc = new Date(`${asOf}T00:00:00.000Z`)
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

// Five steps of the accent colour, so the heatmap follows the light and dark themes.
const levelClass = (count) => {
  if (!count) return 'bg-inset'
  if (count === 1) return 'bg-accent/25'
  if (count === 2) return 'bg-accent/50'
  if (count === 3) return 'bg-accent/75'
  return 'bg-accent'
}

/** A year of submissions as a GitHub-style grid. Takes `{ asOf, activity }` from the activity endpoint. */
export default function ActivityHeatmap({ asOf, activity, variant = 'own' }) {
  // On someone else's profile only active or not is shown, never how many questions.
  const publicView = variant === 'public'
  const todayUtc = new Date(`${asOf}T00:00:00.000Z`)
  const rangeStart = new Date(todayUtc)
  rangeStart.setUTCDate(rangeStart.getUTCDate() - 364)
  const gridStart = new Date(rangeStart)
  gridStart.setUTCDate(gridStart.getUTCDate() - gridStart.getUTCDay())
  const activityByDate = new Map(activity.map(({ date, count }) => [date, count]))
  const weeks = []
  const cursor = new Date(gridStart)

  while (cursor <= todayUtc) {
    const week = []
    for (let day = 0; day < 7; day += 1) {
      const date = new Date(cursor)
      const key = dateKey(date)
      const inRange = date >= rangeStart && date <= todayUtc
      week.push({ date, key, count: inRange ? activityByDate.get(key) ?? 0 : 0, inRange })
      cursor.setUTCDate(cursor.getUTCDate() + 1)
    }
    weeks.push(week)
  }

  const { submissions: yearTotal, activeDays } = getActivitySummary(asOf, activity)
  // A month that only has a sliver of its first week in view gets no label, so it cannot sit on top of the next one.
  const firstMonth = weeks[0][0].date.getUTCMonth()
  const firstMonthWeeks = weeks.findIndex((week) => week[0].date.getUTCMonth() !== firstMonth)
  const monthLabels = weeks.map((week, index) => {
    const month = week[0].date.getUTCMonth()
    if (index === 0 && firstMonthWeeks !== -1 && firstMonthWeeks < 3) return ''
    return index === 0 || month !== weeks[index - 1][0].date.getUTCMonth()
      ? new Intl.DateTimeFormat(undefined, { month: 'short', timeZone: 'UTC' }).format(week[0].date)
      : ''
  })
  const formatDate = (date) => new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date)

  const label = (count, date) => (publicView ? `${count ? 'Active' : 'No activity'} on ${formatDate(date)}` : `${count} ${count === 1 ? 'submission' : 'submissions'} on ${formatDate(date)}`)

  return (
    <section aria-label="Learning activity" className={`p-5 ${panel}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="text-sm font-medium text-fg">
          {publicView
            ? <><span className={mono}>{activeDays}</span> active day{activeDays === 1 ? '' : 's'} <span className="font-normal text-fg-subtle">in the last year</span></>
            : <><span className={mono}>{yearTotal}</span> submission{yearTotal === 1 ? '' : 's'} <span className="font-normal text-fg-subtle">in the last year</span></>}
        </h2>
        {!publicView && <p className={`text-xs text-fg-subtle ${mono}`}>{activeDays} active day{activeDays === 1 ? '' : 's'}</p>}
      </div>
      <div className="mt-4 overflow-x-auto pb-1" role="region" aria-label="Submission activity over the last year" tabIndex={0}>
        <div className="min-w-[720px]">
          <div className="mb-1.5 grid grid-cols-[2rem_1fr] gap-2">
            <span aria-hidden="true" />
            <div className="grid" style={{ gridTemplateColumns: `repeat(${weeks.length}, minmax(0, 1fr))` }}>
              {monthLabels.map((label, index) => <span key={index} className="h-4 text-xs text-fg-subtle">{label}</span>)}
            </div>
          </div>
          <div className="grid grid-cols-[2rem_1fr] gap-2">
            <div className="grid grid-rows-7 text-xs text-fg-subtle">
              {['', 'Mon', '', 'Wed', '', 'Fri', ''].map((label, index) => <span key={index} className="flex h-3 items-center">{label}</span>)}
            </div>
            <div className="grid gap-x-1" style={{ gridTemplateColumns: `repeat(${weeks.length}, minmax(0, 1fr))` }}>
              {weeks.map((week, weekIndex) => (
                <div key={weekIndex} className="grid grid-rows-7 gap-y-1">
                  {week.map(({ date, key, count, inRange }) => (
                    <span
                      key={key}
                      role="img"
                      title={inRange ? label(count, date) : undefined}
                      aria-label={inRange ? label(count, date) : undefined}
                      className={`size-3 rounded-[2px] ${inRange ? levelClass(publicView && count ? 4 : count) : 'invisible'}`}
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      <div className="mt-3 flex items-center justify-end gap-1.5 text-xs text-fg-subtle">
        <span className="mr-1">{publicView ? 'Inactive' : 'Less'}</span>
        {(publicView ? [0, 4] : [0, 1, 2, 3, 4]).map((count) => (
          <span key={count} aria-hidden="true" className={`size-3 rounded-[2px] ${levelClass(count)}`} />
        ))}
        <span className="ml-1">{publicView ? 'Active' : 'More'}</span>
      </div>
    </section>
  )
}


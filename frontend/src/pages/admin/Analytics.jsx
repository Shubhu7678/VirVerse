import { useState } from 'react'
import { fetchAnalytics, sendBackendTestError } from '../../api/admin'
import useAsync from '../../hooks/useAsync'
import { LoadingBlock, ErrorBlock } from '../../components/States'
import AdminTabs from './AdminTabs'
import { LANGUAGE_LABELS } from './Students'

const RANGES = [7, 30, 90]
const mono = 'font-mono tabular-nums'
const panel = 'rounded-2xl border border-line bg-surface'

const shortDate = (key) => new Date(`${key}T00:00:00Z`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' })

function Stat({ label, value, hint }) {
  return (
    <div className={`${panel} px-5 py-4`}>
      <p className="text-xs text-fg-subtle">{label}</p>
      <p className={`mt-1.5 text-2xl font-semibold tracking-tight text-fg ${mono}`}>{value}</p>
      <p className="mt-0.5 min-h-4 text-xs text-fg-subtle">{hint}</p>
    </div>
  )
}

/** A bar per day. Bars are one colour (the ink colour); the exact figure is in each bar's tooltip and in the table for screen readers. */
function DayBars({ title, subtitle, points, unit }) {
  const max = Math.max(...points.map((p) => p.count), 1)
  const total = points.reduce((n, p) => n + p.count, 0)
  const first = points[0]?.date
  const last = points.at(-1)?.date
  return (
    <section aria-label={title} className={`${panel} p-5`}>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold text-fg">{title}</h3>
          <p className="text-[13px] text-fg-subtle">{subtitle}</p>
        </div>
        <p className={`text-sm text-fg-muted ${mono}`}><span className="font-semibold text-fg">{total}</span> {unit}</p>
      </div>
      <div className="mt-5 flex h-36 items-end gap-px sm:gap-0.5" role="img" aria-label={`${title}, ${total} ${unit} from ${first} to ${last}`}>
        {points.map((p) => (
          <div key={p.date} title={`${shortDate(p.date)}: ${p.count}`} className="group flex h-full min-w-0 flex-1 items-end">
            <div className={`w-full rounded-t-sm ${p.count ? 'bg-fg group-hover:opacity-70' : 'bg-line'}`} style={{ height: p.count ? `${Math.max((p.count / max) * 100, 4)}%` : '2px' }} />
          </div>
        ))}
      </div>
      <div className="mt-2 flex justify-between text-[11px] text-fg-subtle">
        <span>{first && shortDate(first)}</span>
        <span className={mono}>peak {max}</span>
        <span>{last && shortDate(last)}</span>
      </div>
    </section>
  )
}

function Funnel({ steps }) {
  return (
    <section aria-label="Where new students stop" className={`${panel} p-5`}>
      <h3 className="text-base font-semibold text-fg">Where new students stop</h3>
      <p className="text-[13px] text-fg-subtle">Everyone who signed up in this period, and how far they got.</p>
      <ol className="mt-5 space-y-3">
        {steps.map((s, i) => (
          <li key={s.id}>
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="text-fg">{s.label}</span>
              <span className={`text-fg-muted ${mono}`}><span className="font-semibold text-fg">{s.count}</span> · {s.percent}%</span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-inset"><div className="h-full rounded-full bg-fg" style={{ width: `${s.percent}%` }} /></div>
            {i > 0 && s.lost > 0 && <p className="mt-1 text-xs text-fg-subtle">{s.lost} stopped before this step</p>}
          </li>
        ))}
      </ol>
    </section>
  )
}

function QuestionTable({ title, subtitle, rows, empty, right }) {
  return (
    <section aria-label={title} className={`${panel} overflow-hidden`}>
      <div className="p-5 pb-3">
        <h3 className="text-base font-semibold text-fg">{title}</h3>
        <p className="text-[13px] text-fg-subtle">{subtitle}</p>
      </div>
      {rows.length === 0 ? (
        <p className="border-t border-line px-5 py-6 text-sm text-fg-muted">{empty}</p>
      ) : (
        <ol className="divide-y divide-line border-t border-line">
          {rows.map((r) => (
            <li key={r.id} className="flex items-center gap-3 px-5 py-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-fg">{r.title}</p>
                <p className="text-xs text-fg-subtle">{LANGUAGE_LABELS[r.language] ?? r.language}{r.detail ? ` · ${r.detail}` : ''}</p>
              </div>
              <span className={`shrink-0 text-sm font-semibold text-fg ${mono}`}>{right(r)}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

// Lets an admin confirm that Sentry is connected: each button makes an error on purpose, and it should appear in Sentry.
function MonitoringCheck() {
  const [message, setMessage] = useState('')
  const frontend = () => {
    setMessage('Sent. A "Test error from the admin panel" issue should appear in your frontend Sentry project within a minute.')
    // Thrown outside React, so it is reported like any other crash in the browser.
    setTimeout(() => { throw new Error('Test error from the admin panel (frontend). Nothing is wrong.') }, 0)
  }
  const backend = async () => {
    const status = await sendBackendTestError()
    setMessage(status === 500 ? 'Sent. A "Monitoring test" issue should appear in your backend Sentry project within a minute.' : `The server answered ${status || 'nothing'}, not 500. Check that you are signed in as admin.`)
  }
  const btn = 'inline-flex h-9 items-center rounded-full border border-line bg-surface px-4 text-[13px] font-medium text-fg transition-colors hover:border-line-strong hover:bg-surface-2'
  return (
    <section aria-label="Error monitoring check" className={`${panel} p-5`}>
      <h3 className="text-base font-semibold text-fg">Error monitoring</h3>
      <p className="text-[13px] text-fg-subtle">Not sure Sentry is connected? Make a test error on purpose and look for it in Sentry. Students never see this.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={frontend} className={btn}>Send a test error from the browser</button>
        <button type="button" onClick={backend} className={btn}>Send a test error from the server</button>
      </div>
      {message && <p role="status" className="mt-3 text-[13px] text-fg-muted">{message}</p>}
    </section>
  )
}

export default function AdminAnalytics() {
  const [days, setDays] = useState(30)
  const { data, loading, error } = useAsync(() => fetchAnalytics(days), `admin-analytics-${days}`)

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <AdminTabs active="analytics" />
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-fg sm:text-3xl">Analytics</h2>
          <p className="mt-1 text-sm text-fg-muted">Sign-ups, activity and where students get stuck. Learners only; days are UTC.</p>
        </div>
        <div className="flex gap-2" role="group" aria-label="Period">
          {RANGES.map((r) => (
            <button key={r} type="button" aria-pressed={days === r} onClick={() => setDays(r)} className={`h-9 rounded-full border px-4 text-[13px] transition-colors ${days === r ? 'border-fg bg-fg font-medium text-bg' : 'border-line bg-surface text-fg-muted hover:border-line-strong hover:text-fg'}`}>
              {r} days
            </button>
          ))}
        </div>
      </header>

      {loading && !data && <LoadingBlock label="Crunching the numbers…" />}
      {error && <ErrorBlock message={error} />}
      {data && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Students" value={data.totals.students} hint="all time" />
            <Stat label={`New in ${data.days} days`} value={data.totals.signups} hint="sign-ups" />
            <Stat label="Active this week" value={data.totals.activeThisWeek} hint="seen in the last 7 days" />
            <Stat label="Daily active" value={data.totals.avgDailyActive} hint="average per day" />
          </div>
          <div className="grid gap-5 lg:grid-cols-2">
            <DayBars title="Sign-ups per day" subtitle="New learner accounts." points={data.signups} unit="sign-ups" />
            <DayBars title="Daily active students" subtitle="Signed in or submitted code that day." points={data.dau} unit="active days" />
          </div>
          <div className="grid gap-5 lg:grid-cols-2">
            <Funnel steps={data.funnel} />
            <QuestionTable
              title="Where they stop"
              subtitle="The last question tried by new students who have gone quiet for 3+ days."
              rows={data.stops.map((s) => ({ ...s, detail: null }))}
              empty="No one has gone quiet yet."
              right={(r) => `${r.count} ${r.count === 1 ? 'student' : 'students'}`}
            />
          </div>
          <QuestionTable
            title="Questions people fail most"
            subtitle="Highest share of wrong attempts, for questions tried at least 5 times in this period."
            rows={data.hardest.map((h) => ({ ...h, detail: `${h.attempts} attempts by ${h.people} ${h.people === 1 ? 'student' : 'students'}` }))}
            empty="Not enough attempts yet. A question needs 5 attempts to appear here."
            right={(r) => `${r.failPercent}% fail`}
          />
          <MonitoringCheck />
        </>
      )}
    </div>
  )
}

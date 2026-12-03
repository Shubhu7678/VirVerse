import { useEffect, useState } from 'react'
import { fetchRunnerStatus } from '../../api/admin'
import { getErrorMessage } from '../../api/client'
import { LoadingBlock, ErrorBlock } from '../../components/States'
import AdminTabs from './AdminTabs'
import { LANGUAGE_LABELS } from './Students'

const REFRESH_MS = 5_000
const mono = 'font-mono tabular-nums'
const panel = 'rounded-2xl border border-line bg-surface'

const seconds = (ms) => (ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`)
const clock = (iso) => new Date(iso).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })

function uptime(totalSeconds) {
  const d = Math.floor(totalSeconds / 86400)
  const h = Math.floor((totalSeconds % 86400) / 3600)
  const m = Math.floor((totalSeconds % 3600) / 60)
  if (d) return `${d}d ${h}h`
  if (h) return `${h}h ${m}m`
  return `${m}m`
}

// Fetches the runner's figures every few seconds while the tab is visible.
function useRunnerStatus() {
  const [state, setState] = useState({ data: null, error: '', updatedAt: null })
  useEffect(() => {
    let alive = true
    let timer
    const tick = async () => {
      if (!document.hidden) {
        try {
          const data = await fetchRunnerStatus()
          if (alive) setState({ data, error: '', updatedAt: Date.now() })
        } catch (err) {
          if (alive) setState((s) => ({ ...s, error: getErrorMessage(err) }))
        }
      }
      if (alive) timer = setTimeout(tick, REFRESH_MS)
    }
    tick()
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [])
  return state
}

/** One line that says how the runner is doing right now, and what students feel. */
function health(data) {
  if (!data.reachable) return { tone: 'bad', title: 'Can’t reach the code runner', text: data.message }
  if (!data.configured) return { tone: 'bad', title: 'Code running is switched off', text: 'No runner is configured on this server, so students cannot run code.' }
  const recentBusy = data.minutes.slice(-5).reduce((n, m) => n + m.busyPercent, 0) / 5
  if (data.lastFiveMinutes.rejected > 0) {
    const n = data.lastFiveMinutes.rejected
    return { tone: 'bad', title: 'Overloaded', text: `${n} ${n === 1 ? 'run was' : 'runs were'} turned away in the last 5 minutes. Those students saw “The code runner is busy”.` }
  }
  if (data.now.queued > 0 || recentBusy >= 70) {
    return { tone: 'warn', title: 'Busy', text: 'Students are waiting in line before their code runs. Runs still go through, just slower.' }
  }
  return { tone: 'good', title: 'Healthy', text: 'Runs start straight away. No one is waiting.' }
}

const TONE = {
  good: { dot: 'bg-success', box: 'border-line' },
  warn: { dot: 'bg-warn', box: 'border-warn/40' },
  bad: { dot: 'bg-danger', box: 'border-danger/40 bg-danger-soft' },
}

function Stat({ label, value, of, hint, tone }) {
  return (
    <div className={`${panel} px-5 py-4`}>
      <p className="text-xs text-fg-subtle">{label}</p>
      <p className={`mt-1.5 text-2xl font-semibold tracking-tight ${tone === 'bad' ? 'text-danger' : 'text-fg'} ${mono}`}>
        {value}
        {of != null && <span className="text-base font-normal text-fg-subtle"> / {of}</span>}
      </p>
      <p className="mt-0.5 min-h-4 text-xs text-fg-subtle">{hint}</p>
    </div>
  )
}

/** A bar per minute for the last hour. Minutes with turned-away runs are red. */
function MinuteBars({ title, subtitle, minutes, value, max, label, summary }) {
  const top = Math.max(max ?? Math.max(...minutes.map(value)), 1)
  return (
    <section aria-label={title} className={`${panel} p-5`}>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold text-fg">{title}</h3>
          <p className="text-[13px] text-fg-subtle">{subtitle}</p>
        </div>
        <p className={`text-sm text-fg-muted ${mono}`}>{summary}</p>
      </div>
      <div className="mt-5 flex h-32 items-end gap-px" role="img" aria-label={`${title}, last 60 minutes. ${summary}`}>
        {minutes.map((m) => {
          const v = value(m)
          return (
            <div key={m.t} title={`${clock(m.t)}: ${label(m)}`} className="group flex h-full min-w-0 flex-1 items-end">
              <div
                className={`w-full rounded-t-sm ${m.rejected ? 'bg-danger' : v ? 'bg-fg' : 'bg-line'} group-hover:opacity-70`}
                style={{ height: v ? `${Math.max((v / top) * 100, 4)}%` : '2px' }}
              />
            </div>
          )
        })}
      </div>
      <div className="mt-2 flex justify-between text-[11px] text-fg-subtle">
        <span>{clock(minutes[0].t)}</span>
        <span>now</span>
      </div>
    </section>
  )
}

function Meter({ label, percent, detail }) {
  const p = Math.max(0, Math.min(100, percent))
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="text-fg">{label}</span>
        <span className={`text-fg-muted ${mono}`}>{detail}</span>
      </div>
      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-inset">
        <div className={`h-full rounded-full ${p >= 90 ? 'bg-danger' : p >= 70 ? 'bg-warn' : 'bg-fg'}`} style={{ width: `${p}%` }} />
      </div>
    </div>
  )
}

const DRIVERS = { remote: 'Runner server', docker: 'Docker on this server', local: 'macOS sandbox (development)' }

export default function AdminRunner() {
  const { data, error, updatedAt } = useRunnerStatus()
  const state = data && health(data)
  const live = data?.reachable && data?.configured

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <AdminTabs active="runner" />
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-fg sm:text-3xl">Code runner</h2>
          <p className="mt-1 text-sm text-fg-muted">How much load the runner is under right now. C, JavaScript and Python all run here.</p>
        </div>
        {updatedAt && (
          <p className="flex items-center gap-2 text-xs text-fg-subtle" aria-live="off">
            <span className="size-1.5 animate-pulse rounded-full bg-success motion-reduce:animate-none" aria-hidden="true" />
            Live · updates every 5 s
          </p>
        )}
      </header>

      {!data && !error && <LoadingBlock label="Asking the runner…" />}
      {!data && error && <ErrorBlock message={error} />}
      {data && (
        <>
          <section aria-live="polite" className={`flex items-start gap-3 rounded-2xl border px-5 py-4 ${TONE[state.tone].box}`}>
            <span className={`mt-1.5 size-2.5 shrink-0 rounded-full ${TONE[state.tone].dot}`} aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-fg">{state.title}</p>
              <p className="text-[13px] text-fg-muted">{state.text}</p>
              {error && <p className="mt-1 text-xs text-danger">Last refresh failed: {error}. Showing the previous figures.</p>}
            </div>
          </section>

          {live && (
            <>
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <Stat label="Running now" value={data.now.running} of={data.limits.maxConcurrent} hint={data.now.runningInteractive ? `${data.now.runningInteractive} in a live terminal` : 'programs at the same time'} />
                <Stat label="Waiting in line" value={data.now.queued} of={data.limits.maxQueued} hint={`most at once: ${data.peak.queued}`} />
                <Stat label="Runs in the last hour" value={data.lastHour.jobs} hint={Object.entries(data.lastHour.byLanguage).map(([l, n]) => `${LANGUAGE_LABELS[l] ?? l} ${n}`).join(' · ') || 'none yet'} />
                <Stat label="Turned away (1 h)" value={data.lastHour.rejected} hint="line was full" tone={data.lastHour.rejected ? 'bad' : undefined} />
              </div>

              <div className="grid gap-5 lg:grid-cols-2">
                <MinuteBars
                  title="How busy, per minute"
                  subtitle="Share of the runner’s slots in use. Red minutes turned someone away."
                  minutes={data.minutes}
                  value={(m) => m.busyPercent}
                  max={100}
                  label={(m) => `${m.busyPercent}% busy, ${m.jobs} runs${m.rejected ? `, ${m.rejected} turned away` : ''}`}
                  summary={`peak ${Math.max(...data.minutes.map((m) => m.busyPercent))}%`}
                />
                <MinuteBars
                  title="Runs per minute"
                  subtitle="Every Run, Submit and terminal session."
                  minutes={data.minutes}
                  value={(m) => m.jobs}
                  label={(m) => `${m.jobs} runs, average wait ${seconds(m.avgWaitMs)}`}
                  summary={`avg wait ${seconds(data.lastHour.avgWaitMs)} · worst ${seconds(data.lastHour.maxWaitMs)}`}
                />
              </div>

              <div className="grid gap-5 lg:grid-cols-2">
                <section aria-label="Server" className={`${panel} space-y-4 p-5`}>
                  <div>
                    <h3 className="text-base font-semibold text-fg">{data.driver === 'local' ? 'This computer' : 'Runner server'}</h3>
                    <p className="text-[13px] text-fg-subtle">
                      {data.driver === 'local'
                        ? 'You are running the site locally, so these are your own computer’s figures, other apps included. The live site shows the runner server.'
                        : 'The machine student code runs on. Students are only slowed down above about 90%.'}
                    </p>
                  </div>
                  <Meter label="CPU" percent={data.host.loadPercent} detail={`${data.host.loadPercent}% of ${data.host.cpus} ${data.host.cpus === 1 ? 'core' : 'cores'}`} />
                  <Meter
                    label="Memory in use"
                    percent={Math.round(((data.host.memoryTotalMb - data.host.memoryFreeMb) / data.host.memoryTotalMb) * 100)}
                    detail={`${((data.host.memoryTotalMb - data.host.memoryFreeMb) / 1024).toFixed(1)} of ${(data.host.memoryTotalMb / 1024).toFixed(1)} GB`}
                  />
                </section>
                <section aria-label="About these figures" className={`${panel} p-5`}>
                  <h3 className="text-base font-semibold text-fg">About these figures</h3>
                  <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
                    <dt className="text-fg-subtle">Runs on</dt><dd className="text-fg">{DRIVERS[data.driver] ?? data.driver}</dd>
                    <dt className="text-fg-subtle">Up for</dt><dd className={`text-fg ${mono}`}>{uptime(data.host.uptimeSeconds)}</dd>
                    <dt className="text-fg-subtle">Since start</dt><dd className={`text-fg ${mono}`}>{data.totals.jobs} runs · {data.totals.rejected} turned away · most at once {data.peak.running}</dd>
                  </dl>
                  <p className="mt-3 text-[13px] text-fg-subtle">
                    Figures reset when the runner restarts. If students are often turned away, raise <code className="font-mono text-xs text-fg-muted">RUNNER_MAX_CONCURRENT</code> on the runner (now {data.limits.maxConcurrent}), as long as CPU stays under about 70%.
                  </p>
                </section>
              </div>
            </>
          )}
        </>
      )}
    </div>
  )
}

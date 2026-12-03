import os from 'node:os';

// In-memory load figures for the admin "Code runner" page. They live in the process that runs the code
// (the runner VM in production), so they reset when it restarts. Nothing here is about who ran what.

const MINUTE = 60_000;
const KEEP_MINUTES = 60;
const startedAt = Date.now();
const minutes = new Map(); // minute start (ms) -> bucket
const totals = { jobs: 0, rejected: 0 };
const peak = { running: 0, queued: 0 };

const minuteOf = (time) => Math.floor(time / MINUTE) * MINUTE;

function bucket(time = Date.now()) {
  const key = minuteOf(time);
  let b = minutes.get(key);
  if (!b) {
    b = { jobs: 0, rejected: 0, waitMsTotal: 0, waitMsMax: 0, slotMs: 0, byLanguage: {} };
    minutes.set(key, b);
    const oldest = key - KEEP_MINUTES * MINUTE;
    for (const k of minutes.keys()) if (k <= oldest) minutes.delete(k);
  }
  return b;
}

/** A program got a slot after waiting `waitMs` in line. */
export function recordStarted({ waitMs, language }) {
  const b = bucket();
  b.jobs += 1;
  b.waitMsTotal += waitMs;
  b.waitMsMax = Math.max(b.waitMsMax, waitMs);
  b.byLanguage[language] = (b.byLanguage[language] ?? 0) + 1;
  totals.jobs += 1;
}

/** A program was turned away because the line was full ("The code runner is busy"). */
export function recordRejected() {
  bucket().rejected += 1;
  totals.rejected += 1;
}

/** A program gave its slot back after holding it for `slotMs`. */
export function recordFinished(slotMs) {
  bucket().slotMs += slotMs;
}

export function recordLoad(running, queued) {
  peak.running = Math.max(peak.running, running);
  peak.queued = Math.max(peak.queued, queued);
}

export function statsSnapshot({ running, runningInteractive, queued, maxConcurrent, maxQueued }, now = Date.now()) {
  const current = minuteOf(now);
  const series = [];
  for (let i = KEEP_MINUTES - 1; i >= 0; i -= 1) {
    const t = current - i * MINUTE;
    const b = minutes.get(t);
    series.push({
      t: new Date(t).toISOString(),
      jobs: b?.jobs ?? 0,
      rejected: b?.rejected ?? 0,
      avgWaitMs: b?.jobs ? Math.round(b.waitMsTotal / b.jobs) : 0,
      maxWaitMs: b?.waitMsMax ?? 0,
      // Share of the runner's slots in use during that minute.
      busyPercent: Math.min(100, Math.round(((b?.slotMs ?? 0) / (maxConcurrent * MINUTE)) * 100)),
    });
  }

  const hour = [...minutes.entries()].filter(([t]) => t > current - KEEP_MINUTES * MINUTE).map(([, b]) => b);
  const jobs = hour.reduce((n, b) => n + b.jobs, 0);
  const byLanguage = {};
  for (const b of hour) for (const [l, n] of Object.entries(b.byLanguage)) byLanguage[l] = (byLanguage[l] ?? 0) + n;
  const lastFive = series.slice(-5);

  const cpus = os.cpus().length || 1;
  return {
    startedAt: new Date(startedAt).toISOString(),
    now: { running, runningInteractive, queued },
    limits: { maxConcurrent, maxQueued },
    peak: { ...peak },
    totals: { ...totals },
    lastHour: {
      jobs,
      rejected: hour.reduce((n, b) => n + b.rejected, 0),
      avgWaitMs: jobs ? Math.round(hour.reduce((n, b) => n + b.waitMsTotal, 0) / jobs) : 0,
      maxWaitMs: hour.reduce((n, b) => Math.max(n, b.waitMsMax), 0),
      byLanguage,
    },
    lastFiveMinutes: {
      jobs: lastFive.reduce((n, m) => n + m.jobs, 0),
      rejected: lastFive.reduce((n, m) => n + m.rejected, 0),
    },
    minutes: series,
    host: {
      cpus,
      loadPercent: Math.round((os.loadavg()[0] / cpus) * 100),
      memoryTotalMb: Math.round(os.totalmem() / 1024 / 1024),
      memoryFreeMb: Math.round(os.freemem() / 1024 / 1024),
      uptimeSeconds: Math.round((now - startedAt) / 1000),
    },
  };
}

export function resetStatsForTests() {
  minutes.clear();
  totals.jobs = 0;
  totals.rejected = 0;
  peak.running = 0;
  peak.queued = 0;
}

import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowRight, Check, Clock, Crown, Play, Timer, Trophy, Users, X, Zap } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { answerContest, fetchContestBoard, fetchContestToday, nextContestQuestion, startContest } from '../api/contest'
import { getErrorMessage } from '../api/client'
import Avatar from '../components/ui/Avatar'
import { ErrorBlock } from '../components/States'
import { countdown, factorAt, istTime, worth } from '../utils/contestClock'

const mono = 'font-mono tabular-nums'
const panel = 'rounded-2xl border border-line bg-surface'
const LETTERS = ['A', 'B', 'C', 'D']
const MEDALS = ['🥇', '🥈', '🥉']
const BREAK_SECONDS = 15

/** Ticks every `ms` so countdowns move. */
function useNow(ms = 1000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms)
    return () => clearInterval(id)
  }, [ms])
  return now
}

const shiftDate = (date, days) => new Date(Date.parse(`${date}T00:00:00Z`) + days * 86400000).toISOString().slice(0, 10)
const seconds = (ms) => `${(ms / 1000).toFixed(1)} s`

/** The day's leaderboard: medals for the top three, your row highlighted (and added below when you are further down). */
function Board({ board, meId, title, live = false, compact = false }) {
  if (!board) return <div className="skeleton h-64 rounded-2xl" role="status" aria-label="Loading the leaderboard" />
  const rows = compact ? board.top.slice(0, 10) : board.top
  const meShown = board.me && rows.some((r) => r.id === board.me.id)
  return (
    <section aria-label={title} className={panel}>
      <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
        <h2 className="flex items-center gap-2 text-sm font-medium text-fg">
          <Trophy className="size-4 text-warn" aria-hidden="true" />{title}
        </h2>
        <span className="flex items-center gap-2 text-xs text-fg-subtle">
          {live && <span className="inline-flex items-center gap-1 font-semibold text-danger"><span className="size-1.5 animate-pulse rounded-full bg-danger" aria-hidden="true" />LIVE</span>}
          <span className={mono}>{board.players}</span> playing
        </span>
      </div>
      {rows.length === 0 ? (
        <p className="px-4 py-8 text-center text-[13px] text-fg-muted">Nobody has played yet. Be the first on the board.</p>
      ) : (
        <ol className="divide-y divide-line">
          {rows.map((p) => <BoardRow key={p.id} p={p} me={p.id === meId} />)}
          {board.me && !meShown && (
            <>
              <li className="px-4 py-1 text-center text-xs text-fg-subtle" aria-hidden="true">⋯</li>
              <BoardRow p={board.me} me />
            </>
          )}
        </ol>
      )}
    </section>
  )
}

function BoardRow({ p, me }) {
  return (
    <li className={`flex items-center gap-3 px-4 py-2.5 ${me ? 'bg-surface-2' : ''}`}>
      <span className={`w-6 shrink-0 text-center ${MEDALS[p.rank - 1] ? 'text-base' : `text-xs text-fg-subtle ${mono}`}`}>{MEDALS[p.rank - 1] ?? p.rank}</span>
      <Avatar name={p.name} src={p.avatarUrl} className="size-7 text-[10px]" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-medium text-fg">{me ? `${p.name} (you)` : p.name}</p>
        <p className={`text-[11px] text-fg-subtle ${mono}`}>{p.correct}/{p.answered} right{p.finished ? ' · done' : ''}</p>
      </div>
      <span className={`shrink-0 text-sm font-semibold text-fg ${mono}`}>{p.points}</span>
    </li>
  )
}

/** One dot per question: green right, red wrong, grey missed, outlined still to come. */
function Dots({ total, answers, current }) {
  return (
    <ol className="flex flex-wrap gap-1" aria-label="Your answers so far">
      {Array.from({ length: total }, (_, i) => {
        const a = answers[i]
        const cls = a ? (a.correct ? 'bg-success' : a.choice === null ? 'bg-fg-subtle/50' : 'bg-danger') : i === current ? 'bg-fg' : 'bg-inset'
        return <li key={i} className={`h-1.5 w-4 rounded-full ${cls}`} title={a ? `Question ${i + 1}: ${a.correct ? `+${a.points}` : a.choice === null ? 'missed' : 'wrong'}` : `Question ${i + 1}`} />
      })}
    </ol>
  )
}

function Rule({ icon: Icon, title, text }) {
  return (
    <li className="flex gap-3">
      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-inset text-fg"><Icon className="size-4" aria-hidden="true" /></span>
      <div>
        <p className="text-[13px] font-medium text-fg">{title}</p>
        <p className="text-[12px] text-fg-muted">{text}</p>
      </div>
    </li>
  )
}

/** Before you start: when it runs, how points work, and the start button. */
function Lobby({ info, offset, onStart, starting, startError }) {
  const now = useNow() + offset
  const n = info.questionCount
  const live = info.phase === 'open'
  const factor = live ? factorAt(info.startsAt, info.lastStartAt, now) : 1
  const entry = info.entry

  return (
    <section aria-label="Daily contest" className={`overflow-hidden ${panel}`}>
      <div className="relative p-6 sm:p-8">
        <div className="pointer-events-none absolute -top-24 -right-24 size-72 rounded-full bg-warn/10 blur-3xl" aria-hidden="true" />
        <p className="flex items-center gap-2 text-xs font-medium text-fg-muted">
          {live || info.phase === 'late'
            ? <span className="inline-flex items-center gap-1.5 rounded-full bg-danger-soft px-2 py-0.5 font-semibold text-danger"><span className="size-1.5 animate-pulse rounded-full bg-danger" aria-hidden="true" />LIVE NOW</span>
            : <span className="rounded-full bg-inset px-2 py-0.5">Every day · 8 PM to 12 AM IST</span>}
        </p>
        <h1 className="mt-3 flex flex-wrap items-center gap-3 text-2xl font-semibold tracking-tight text-fg sm:text-3xl">
          Daily contest ⚡
          {n > 0 && <span className="rounded-full border border-line-strong px-2.5 py-0.5 text-[13px] font-medium tracking-normal text-fg">Today: {info.topic === 'mixed' || !info.topic ? 'C, Python & JavaScript' : info.topic}</span>}
        </h1>
        <p className="mt-1.5 max-w-xl text-[14px] text-fg-muted">
          {n} quick {info.topic && info.topic !== 'mixed' ? `${info.topic} ` : ''}{n === 1 ? 'question' : 'questions'}, one minute each. Answer fast and start early to score more. A leaderboard after every question.
        </p>

        <div className="mt-6">
          {n === 0 ? (
            <p className="rounded-xl border border-dashed border-line p-4 text-[13px] text-fg-muted">There is no contest today. Come back tomorrow at 8 PM.</p>
          ) : entry?.finished ? (
            <p className="rounded-xl bg-success-soft p-4 text-[13px] text-fg">You finished today with <span className={`font-semibold ${mono}`}>{entry.points}</span> points. Results stay live until midnight.</p>
          ) : entry ? (
            <div className="flex flex-wrap items-center gap-4">
              <button type="button" onClick={onStart} disabled={starting} className="inline-flex h-11 items-center gap-2 rounded-full bg-cta px-6 text-[14px] font-semibold text-cta-fg transition-colors hover:bg-cta-hover disabled:opacity-60">
                <Play className="size-4" aria-hidden="true" /> Continue with question {entry.answered + 1}
              </button>
              <span className="text-[13px] text-fg-muted">Your next minute starts when you press it.</span>
            </div>
          ) : info.phase === 'soon' ? (
            <div>
              <p className="text-[13px] text-fg-muted">Opens at {istTime(info.startsAt)} IST in</p>
              <p className={`mt-1 text-4xl font-semibold tracking-tight text-fg ${mono}`}>{countdown(new Date(info.startsAt).getTime() - now)}</p>
            </div>
          ) : live ? (
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
              <button type="button" onClick={onStart} disabled={starting} className="inline-flex h-12 items-center gap-2 rounded-full bg-cta px-7 text-[15px] font-semibold text-cta-fg shadow-lg transition-transform hover:scale-[1.02] hover:bg-cta-hover disabled:opacity-60">
                <Zap className="size-4.5" aria-hidden="true" /> {starting ? 'Starting…' : 'Start now'}
              </button>
              <div>
                <p className="text-[13px] text-fg">Start now for <span className={`font-semibold text-success ${mono}`}>×{factor.toFixed(2)}</span> points</p>
                <p className="text-[12px] text-fg-subtle">It drops a little every minute · last start {istTime(info.lastStartAt)} · ends in {countdown(new Date(info.endsAt).getTime() - now)}</p>
              </div>
            </div>
          ) : (
            <p className="rounded-xl border border-dashed border-line p-4 text-[13px] text-fg-muted">It is too late to start today (last start was {istTime(info.lastStartAt)}). Watch the leaderboard, and come back tomorrow at 8 PM.</p>
          )}
          {startError && <p role="alert" className="mt-3 text-[13px] text-danger">{startError}</p>}
        </div>
      </div>
      <ul className="grid gap-4 border-t border-line bg-surface-2/50 p-6 sm:grid-cols-3 sm:p-8">
        <Rule icon={Timer} title="1 minute each" text="The questions come one after another. When the minute runs out, the question is missed." />
        <Rule icon={Zap} title="Faster is more" text="A right answer is worth 100 at once, down to 50 at the last second. Wrong is 0." />
        <Rule icon={Clock} title="Start early" text="Starting at 8 PM gives ×1.00. It falls slowly to ×0.50 by the last start." />
      </ul>
    </section>
  )
}

/** One question with its minute running. */
function Question({ q, offset, factor, answers, onAnswer, busy }) {
  const now = useNow(100) + offset
  const left = new Date(q.deadline).getTime() - now
  const elapsed = 60000 - left
  const pct = Math.max(0, Math.min(100, (left / 60000) * 100))
  const firedRef = useRef(false)

  useEffect(() => {
    if (left <= 0 && !firedRef.current && !busy) {
      firedRef.current = true
      onAnswer(null)
    }
  }, [left, busy, onAnswer])

  useEffect(() => {
    const onKey = (e) => {
      if (busy || e.metaKey || e.ctrlKey || e.altKey) return
      const i = ['1', '2', '3', '4'].indexOf(e.key) >= 0 ? Number(e.key) - 1 : LETTERS.indexOf(e.key.toUpperCase())
      if (i >= 0 && i < q.options.length) onAnswer(i)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [busy, onAnswer, q.options.length])

  const tone = left <= 10000 ? 'bg-danger' : left <= 20000 ? 'bg-warn' : 'bg-success'
  return (
    <section aria-label={`Question ${q.index + 1} of ${q.total}`} className={`overflow-hidden ${panel}`}>
      <div className="h-1.5 bg-inset" role="progressbar" aria-valuemin={0} aria-valuemax={60} aria-valuenow={Math.ceil(Math.max(left, 0) / 1000)} aria-label="Time left">
        <div className={`h-full ${tone} transition-[width] duration-100 ease-linear`} style={{ width: `${pct}%` }} />
      </div>
      <div className="p-5 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-2">
            <p className="flex items-center gap-2 text-xs font-medium text-fg-muted">
              <span>Question <span className={`text-fg ${mono}`}>{q.index + 1}</span> of {q.total}</span>
              {q.topic && <span className="rounded-full bg-inset px-2 py-0.5 text-[11px] text-fg">{q.topic}</span>}
            </p>
            <Dots total={q.total} answers={answers} current={q.index} />
          </div>
          <div className="flex items-center gap-4">
            <p className="text-right text-xs text-fg-subtle">Worth now<span className={`block text-base font-semibold text-fg ${mono}`}>{worth(elapsed, factor)}</span></p>
            <p className={`grid size-14 place-items-center rounded-full border-2 text-lg font-semibold ${mono} ${left <= 10000 ? 'border-danger text-danger' : 'border-line-strong text-fg'}`} aria-live="off">
              {Math.max(0, Math.ceil(left / 1000))}
            </p>
          </div>
        </div>

        <h2 className="mt-6 text-xl leading-snug font-semibold tracking-tight text-fg sm:text-2xl">{q.text}</h2>

        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {q.options.map((option, i) => (
            <button key={i} type="button" disabled={busy} onClick={() => onAnswer(i)}
              className="group flex min-h-16 items-center gap-3 rounded-xl border border-line bg-surface-2 px-4 py-3 text-left text-[15px] text-fg transition-all hover:-translate-y-0.5 hover:border-fg hover:shadow-md disabled:pointer-events-none disabled:opacity-60">
              <span className={`grid size-8 shrink-0 place-items-center rounded-lg border border-line-strong bg-surface text-[13px] font-semibold text-fg-muted group-hover:border-fg group-hover:bg-fg group-hover:text-bg ${mono}`}>{LETTERS[i]}</span>
              <span className="min-w-0 break-words">{option}</span>
            </button>
          ))}
        </div>
        <p className="mt-4 text-[11.5px] text-fg-subtle max-sm:hidden">Tip: press 1 to 4 (or A to D) to answer.</p>
      </div>
    </section>
  )
}

/** Between questions: how you did, how everyone did on it, and the leaderboard. */
function Between({ q, result, board, meId, onNext, busy }) {
  const last = result.finished
  const [left, setLeft] = useState(BREAK_SECONDS)
  useEffect(() => {
    if (last) return undefined
    const id = setInterval(() => setLeft((s) => s - 1), 1000)
    return () => clearInterval(id)
  }, [last])
  useEffect(() => {
    if (!last && left <= 0 && !busy) onNext()
  }, [left, last, busy, onNext])

  const timeUp = result.choice === null
  const stats = board?.question
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
      <section aria-label="Your answer" className={`overflow-hidden ${panel}`}>
        <div className={`flex flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-6 ${result.correct ? 'bg-success-soft' : timeUp ? 'bg-inset' : 'bg-danger-soft'}`}>
          <p className={`flex items-center gap-2 text-lg font-semibold ${result.correct ? 'text-success' : timeUp ? 'text-fg' : 'text-danger'}`}>
            {result.correct ? <Check className="size-5" strokeWidth={3} aria-hidden="true" /> : timeUp ? <Timer className="size-5" aria-hidden="true" /> : <X className="size-5" strokeWidth={3} aria-hidden="true" />}
            {result.correct ? 'Correct!' : timeUp ? (result.late ? 'Too late' : "Time's up") : 'Not quite'}
          </p>
          <p className="text-right">
            <span className={`text-2xl font-semibold ${result.correct ? 'text-success' : 'text-fg-subtle'} ${mono}`}>+{result.points}</span>
            {result.correct && <span className={`ml-2 text-xs text-fg-muted ${mono}`}>in {seconds(result.ms)}</span>}
          </p>
        </div>
        <div className="space-y-4 p-5 sm:p-6">
          <p className="text-[15px] font-medium text-fg">{q.topic && <span className="mr-2 rounded-full bg-inset px-2 py-0.5 align-middle text-[11px] font-normal text-fg-muted">{q.topic}</span>}{q.text}</p>
          <ul className="grid gap-2 sm:grid-cols-2">
            {q.options.map((option, i) => {
              const right = i === result.answer
              const mine = i === result.choice
              return (
                <li key={i} className={`flex items-center gap-2.5 rounded-lg border px-3 py-2 text-[13.5px] ${right ? 'border-success/50 bg-success-soft text-fg' : mine ? 'border-danger/50 bg-danger-soft text-fg' : 'border-line text-fg-muted'}`}>
                  <span className={`font-semibold ${mono}`}>{LETTERS[i]}</span>
                  <span className="min-w-0 flex-1 break-words">{option}</span>
                  {right && <Check className="size-4 text-success" aria-label="Right answer" />}
                  {mine && !right && <X className="size-4 text-danger" aria-label="Your answer" />}
                </li>
              )
            })}
          </ul>
          {result.explain && <p className="rounded-lg bg-inset px-3 py-2 text-[13px] text-fg-muted">💡 {result.explain}</p>}
          {stats && (
            <div className="flex flex-wrap gap-x-5 gap-y-1 text-[12.5px] text-fg-muted">
              <span className="inline-flex items-center gap-1.5"><Users className="size-3.5" aria-hidden="true" /><span className={`font-semibold text-fg ${mono}`}>{stats.correct}</span> of {stats.answered} got it right</span>
              {stats.fastest && (
                <span className="inline-flex items-center gap-1.5"><Zap className="size-3.5 text-warn" aria-hidden="true" />Fastest: <span className="font-medium text-fg">{stats.fastest.id === meId ? 'You' : stats.fastest.name}</span> in <span className={mono}>{seconds(stats.fastest.ms)}</span></span>
              )}
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
            <p className="text-[13px] text-fg-muted">Total <span className={`font-semibold text-fg ${mono}`}>{result.total}</span> pts{board?.me && <> · you are <span className="font-semibold text-fg">#{board.me.rank}</span> of {board.players}</>}</p>
            <button type="button" onClick={onNext} disabled={busy} className="inline-flex h-10 items-center gap-2 rounded-full bg-cta px-5 text-[13.5px] font-semibold text-cta-fg transition-colors hover:bg-cta-hover disabled:opacity-60">
              {last ? 'See my results' : <>Next question <span className={`text-cta-fg/70 ${mono}`}>{Math.max(left, 0)}</span></>}
              <ArrowRight className="size-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>
      <Board board={board} meId={meId} title="Leaderboard" live compact />
    </div>
  )
}

/** After the last question: score, rank and each answer. */
function Finished({ entry, board, meId, info }) {
  const rank = board?.me?.rank
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
      <section aria-label="Your result" className={`overflow-hidden ${panel}`}>
        <div className="relative p-6 text-center sm:p-8">
          <div className="pointer-events-none absolute inset-x-0 -top-20 mx-auto size-64 rounded-full bg-success/10 blur-3xl" aria-hidden="true" />
          <p className="text-4xl" aria-hidden="true">{rank && rank <= 3 ? MEDALS[rank - 1] : '🎉'}</p>
          <h1 className="mt-2 text-xl font-semibold text-fg">{rank ? `You are #${rank} of ${board.players}` : 'All done!'}</h1>
          <p className={`mt-3 text-5xl font-semibold tracking-tight text-fg ${mono}`}>{entry.points}<span className="ml-1 text-base font-normal text-fg-subtle">pts</span></p>
          <p className="mt-2 text-[13px] text-fg-muted"><span className={mono}>{entry.correct}/{info.questionCount}</span> right · start bonus <span className={mono}>×{entry.startFactor.toFixed(2)}</span></p>
          {entry.bonus > 0 && (
            <p className="mx-auto mt-4 inline-flex items-center gap-1.5 rounded-full bg-warn-soft px-3 py-1 text-[12.5px] text-fg">
              <Zap className="size-3.5 text-warn" aria-hidden="true" /><span className={`font-semibold ${mono}`}>+{entry.bonus}</span> added to your main points <span className="text-fg-muted">(one tenth of {entry.points})</span>
            </p>
          )}
          <p className="mt-3 text-[12px] text-fg-subtle">You have played today's contest. Others can still play until {istTime(info.endsAt)} IST, so your place may change.</p>
        </div>
        <ol className="grid grid-cols-5 gap-2 border-t border-line p-5 sm:grid-cols-8 sm:p-6">
          {entry.answers.map((a, i) => (
            <li key={i} className={`rounded-lg px-2 py-1.5 text-center ${a.correct ? 'bg-success-soft' : a.choice === null ? 'bg-inset' : 'bg-danger-soft'}`} title={a.correct ? `Right in ${seconds(a.ms)}` : a.choice === null ? 'Missed' : 'Wrong'}>
              <span className="block text-[10.5px] text-fg-subtle">Q{i + 1}</span>
              <span className={`text-[13px] font-semibold ${a.correct ? 'text-success' : 'text-fg-subtle'} ${mono}`}>{a.correct ? `+${a.points}` : a.choice === null ? '–' : '✗'}</span>
            </li>
          ))}
        </ol>
        {info.review && <Review review={info.review} answers={entry.answers} />}
      </section>
      <Board board={board} meId={meId} title="Today's leaderboard" live />
    </div>
  )
}

/** Every question of today's contest with the right answer, yours, and why. Read-only: no second run. */
function Review({ review, answers }) {
  return (
    <div className="border-t border-line p-5 sm:p-6">
      <h2 className="text-sm font-medium text-fg">Review your answers</h2>
      <p className="mt-0.5 text-[12px] text-fg-subtle">Read through today's questions. You can play again tomorrow at 8 PM.</p>
      <ol className="mt-4 space-y-3">
        {review.map((q, i) => {
          const a = answers?.[i]
          return (
            <li key={i} className="rounded-xl border border-line p-4">
              <div className="flex items-start justify-between gap-3">
                <p className="text-[14px] font-medium text-fg"><span className={`mr-2 text-fg-subtle ${mono}`}>{i + 1}.</span>{q.text}</p>
                <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11.5px] font-semibold ${mono} ${a?.correct ? 'bg-success-soft text-success' : a && a.choice !== null ? 'bg-danger-soft text-danger' : 'bg-inset text-fg-subtle'}`}>
                  {a?.correct ? `+${a.points}` : a && a.choice !== null ? 'wrong' : 'missed'}
                </span>
              </div>
              {q.topic && <span className="mt-1.5 inline-block rounded-full bg-inset px-2 py-0.5 text-[10.5px] text-fg-muted">{q.topic}</span>}
              <ul className="mt-3 grid gap-1.5 sm:grid-cols-2">
                {q.options.map((option, j) => {
                  const right = j === q.answer
                  const mine = a && j === a.choice
                  return (
                    <li key={j} className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-[13px] ${right ? 'border-success/50 bg-success-soft text-fg' : mine ? 'border-danger/50 bg-danger-soft text-fg' : 'border-line text-fg-muted'}`}>
                      <span className={`font-semibold ${mono}`}>{LETTERS[j]}</span>
                      <span className="min-w-0 flex-1 break-words">{option}</span>
                      {right && <Check className="size-3.5 text-success" aria-label="Right answer" />}
                      {mine && !right && <span className="text-[11px] text-danger">your answer</span>}
                    </li>
                  )
                })}
              </ul>
              {q.explain && <p className="mt-2.5 text-[12.5px] text-fg-muted">💡 {q.explain}</p>}
            </li>
          )
        })}
      </ol>
    </div>
  )
}

export default function Contest() {
  const { user, loadSession } = useAuth()
  const meId = user?.id
  const [info, setInfo] = useState(null)
  const [error, setError] = useState('')
  const [offset, setOffset] = useState(0) // server time minus this device's time
  const [mode, setMode] = useState('lobby') // lobby | question | between | done
  const [q, setQ] = useState(null)
  const [result, setResult] = useState(null)
  const [answers, setAnswers] = useState([])
  const [board, setBoard] = useState(null)
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState('')
  const [yesterday, setYesterday] = useState(null)

  const load = useCallback(async () => {
    try {
      const data = await fetchContestToday()
      setOffset(new Date(data.now).getTime() - Date.now())
      setInfo(data)
      setAnswers(data.entry?.answers ?? [])
      if (data.entry?.finished) setMode('done')
      return data
    } catch (e) {
      setError(getErrorMessage(e, 'Could not load the contest.'))
      return null
    }
  }, [])

  useEffect(() => { load() }, [load])

  // Today's board, refreshed while the contest runs (not while a question is on screen).
  const refreshBoard = useCallback(async (params = {}) => {
    try { setBoard(await fetchContestBoard(params)) } catch { /* the board is extra; keep the last one */ }
  }, [])
  useEffect(() => {
    if (!info || mode === 'question') return undefined
    refreshBoard(mode === 'between' && q ? { q: q.index } : {})
    if (info.phase !== 'open' && info.phase !== 'late') return undefined
    const id = setInterval(() => refreshBoard(mode === 'between' && q ? { q: q.index } : {}), 15000)
    return () => clearInterval(id)
  }, [info, mode, q, refreshBoard])

  // Before 8 PM (or with no contest today): yesterday's winners.
  useEffect(() => {
    if (!info || (info.phase !== 'soon' && info.questionCount > 0)) return
    fetchContestBoard({ date: shiftDate(info.date, -1) }).then(setYesterday).catch(() => {})
  }, [info])

  const serve = useCallback(async () => {
    setBusy(true)
    setActionError('')
    try {
      const data = await nextContestQuestion()
      if (data.done) {
        setAnswers(data.entry.answers)
        setInfo((i) => ({ ...i, entry: data.entry }))
        setMode('done')
      } else {
        setOffset(new Date(data.now).getTime() - Date.now())
        setQ(data)
        setResult(null)
        setMode('question')
      }
    } catch (e) {
      setActionError(getErrorMessage(e, 'Could not load the next question.'))
    } finally {
      setBusy(false)
    }
  }, [])

  const begin = async () => {
    setBusy(true)
    setActionError('')
    try {
      if (!info.entry) await startContest()
      await serve()
    } catch (e) {
      setActionError(getErrorMessage(e, 'Could not start the contest.'))
      setBusy(false)
    }
  }

  const onAnswer = useCallback(async (choice) => {
    if (!q) return
    setBusy(true)
    try {
      const r = await answerContest(q.index, choice)
      const given = { choice: r.choice, correct: r.correct, ms: r.ms, points: r.points }
      setAnswers((list) => [...list.slice(0, q.index), given])
      setResult(r)
      setBoard(null)
      setMode('between')
      if (r.finished) setInfo((i) => ({ ...i, entry: { ...(i.entry ?? {}), finished: true, points: r.total } }))
    } catch (e) {
      // Usually the minute already ran out; ask for the current question again.
      setActionError(getErrorMessage(e, 'That answer did not go through.'))
      await serve()
    } finally {
      setBusy(false)
    }
  }, [q, serve])

  const afterBreak = useCallback(async () => {
    if (result?.finished) {
      loadSession().catch(() => {}) // the main points just went up
      const data = await load()
      if (data) setMode('done')
      return
    }
    await serve()
  }, [result, load, serve, loadSession])

  if (error) return <div className="mx-auto max-w-5xl"><ErrorBlock message={error} /></div>
  if (!info) return <div className="mx-auto max-w-5xl space-y-6"><div className="skeleton h-72 rounded-2xl" role="status" aria-label="Loading the contest" /></div>

  const factor = info.entry?.startFactor ?? info.startFactorNow ?? 1
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {actionError && mode !== 'lobby' && <p role="alert" className="rounded-xl bg-danger-soft px-4 py-2.5 text-[13px] text-danger">{actionError}</p>}
      {mode === 'question' && q && <Question q={q} offset={offset} factor={factor} answers={answers} onAnswer={onAnswer} busy={busy} />}
      {mode === 'between' && q && result && <Between q={q} result={result} board={board} meId={meId} onNext={afterBreak} busy={busy} />}
      {mode === 'done' && info.entry && <Finished entry={{ ...info.entry, answers: info.entry.answers ?? answers }} board={board} meId={meId} info={info} />}
      {mode === 'lobby' && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
          <Lobby info={info} offset={offset} onStart={begin} starting={busy} startError={actionError} />
          {info.phase === 'open' || info.phase === 'late'
            ? <Board board={board} meId={meId} title="Today's leaderboard" live />
            : yesterday && (
              <div className="space-y-2">
                <p className="flex items-center gap-1.5 px-1 text-xs text-fg-subtle"><Crown className="size-3.5 text-warn" aria-hidden="true" />Yesterday's winners</p>
                <Board board={yesterday} meId={meId} title="Yesterday" compact />
              </div>
            )}
        </div>
      )}
    </div>
  )
}

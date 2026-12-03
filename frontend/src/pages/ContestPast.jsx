import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Users } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { fetchContestBoard, fetchPastContest } from '../api/contest'
import { getErrorMessage } from '../api/client'
import { ErrorBlock } from '../components/States'
import { Board, MEDALS, Review, mono, panel, topicLabel } from '../components/contest/parts'
import { contestDay } from '../utils/contestClock'

/** A finished contest: its final leaderboard, your result, and every question with the right answer. */
export default function ContestPast() {
  const { date } = useParams()
  const { user } = useAuth()
  const [day, setDay] = useState(null)
  const [board, setBoard] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let alive = true
    setDay(null)
    setBoard(null)
    setError('')
    Promise.all([fetchPastContest(date), fetchContestBoard({ date })])
      .then(([d, b]) => { if (alive) { setDay(d); setBoard(b) } })
      .catch((e) => alive && setError(getErrorMessage(e, 'Could not load this contest.')))
    return () => { alive = false }
  }, [date])

  const back = (
    <Link to="/contest" className="inline-flex items-center gap-1.5 text-[13px] text-fg-muted hover:text-fg">
      <ArrowLeft className="size-4" aria-hidden="true" />Daily contest
    </Link>
  )
  if (error) return <div className="mx-auto max-w-6xl space-y-4">{back}<ErrorBlock message={error} /></div>
  if (!day) return <div className="mx-auto max-w-6xl space-y-4">{back}<div className="skeleton h-72 rounded-2xl" role="status" aria-label="Loading the contest" /></div>

  const entry = day.entry
  const me = board?.me
  const rank = me?.rank
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {back}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        <section aria-label={`Contest #${day.number}`} className={`overflow-hidden ${panel}`}>
          <div className="p-6 sm:p-8">
            <p className="flex flex-wrap items-center gap-2 text-xs font-medium text-fg-muted">
              <span className="rounded-full bg-inset px-2 py-0.5">Ended</span>
              <span>{contestDay(day.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</span>
            </p>
            <h1 className={`mt-3 text-2xl font-semibold tracking-tight text-fg sm:text-3xl`}>Contest <span className="tabular-nums">#{day.number}</span></h1>
            <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[14px] text-fg-muted">
              <span>{day.questions.length} questions · {topicLabel(day.topic)}</span>
              {board && <span className="inline-flex items-center gap-1"><Users className="size-3.5" aria-hidden="true" /><span className={mono}>{board.players}</span> played</span>}
            </p>

            {entry ? (
              <div className="mt-6 flex flex-wrap items-center gap-x-8 gap-y-4 rounded-xl bg-surface-2 p-4 sm:p-5">
                <div>
                  <p className="text-xs text-fg-muted">Your place</p>
                  <p className={`text-3xl font-semibold text-fg ${mono}`}>{rank ? <>{MEDALS[rank - 1] ?? ''}#{rank}</> : '—'}<span className="ml-1 text-sm font-normal text-fg-subtle">{board ? `of ${board.players}` : ''}</span></p>
                </div>
                <div>
                  <p className="text-xs text-fg-muted">Points</p>
                  <p className={`text-3xl font-semibold text-fg ${mono}`}>{entry.points}</p>
                </div>
                <div>
                  <p className="text-xs text-fg-muted">Right</p>
                  <p className={`text-3xl font-semibold text-fg ${mono}`}>{entry.correct}<span className="text-sm font-normal text-fg-subtle">/{day.questions.length}</span></p>
                </div>
                <div className="text-[12.5px] text-fg-muted">
                  start bonus <span className={`font-semibold text-fg ${mono}`}>×{entry.startFactor.toFixed(2)}</span>
                  {entry.bonus > 0 && <span className="block">+<span className={mono}>{entry.bonus}</span> went to your main points</span>}
                </div>
              </div>
            ) : (
              <p className="mt-6 rounded-xl border border-dashed border-line p-4 text-[13px] text-fg-muted">You did not play this one. Read the questions below, and catch the next contest at 8 PM.</p>
            )}
          </div>
          <Review review={day.questions} answers={entry?.answers} note={entry ? 'Every question with the right answer and yours.' : 'Every question with the right answer.'} />
        </section>
        <Board board={board} meId={user?.id} title="Final leaderboard" />
      </div>
    </div>
  )
}

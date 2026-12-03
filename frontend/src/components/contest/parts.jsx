import { Check, Trophy } from 'lucide-react'
import Avatar from '../ui/Avatar'

// Pieces of the daily contest shared by today's page and the past contests.
export const mono = 'font-mono tabular-nums'
export const panel = 'rounded-2xl border border-line bg-surface'
export const LETTERS = ['A', 'B', 'C', 'D']
export const MEDALS = ['🥇', '🥈', '🥉']

/** "C", "Python", "JavaScript" or, for a mix, all three. */
export const topicLabel = (topic) => (!topic || topic === 'mixed' ? 'C, Python & JavaScript' : topic)

/** The day's leaderboard: medals for the top three, your row highlighted (and added below when you are further down). */
export function Board({ board, meId, title, live = false, compact = false }) {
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
          {board.final && <span className="rounded-full bg-inset px-1.5 py-0.5 text-[10.5px] font-medium text-fg-muted">Final</span>}
          <span className={mono}>{board.players}</span> {board.final ? 'played' : 'playing'}
        </span>
      </div>
      {rows.length === 0 ? (
        <p className="px-4 py-8 text-center text-[13px] text-fg-muted">{board.final ? 'Nobody was on the board.' : 'Nobody has played yet. Be the first on the board.'}</p>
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

/** Every question of a contest with the right answer, yours, and why. Read-only: no second run. */
export function Review({ review, answers, note = "Read through today's questions. You can play again tomorrow at 8 PM." }) {
  return (
    <div className="border-t border-line p-5 sm:p-6">
      <h2 className="text-sm font-medium text-fg">Review your answers</h2>
      <p className="mt-0.5 text-[12px] text-fg-subtle">{note}</p>
      <ol className="mt-4 space-y-3">
        {review.map((q, i) => {
          const a = answers?.[i]
          return (
            <li key={i} className="rounded-xl border border-line p-4">
              <div className="flex items-start justify-between gap-3">
                <p className="text-[14px] font-medium text-fg"><span className={`mr-2 text-fg-subtle ${mono}`}>{i + 1}.</span>{q.text}</p>
                <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11.5px] font-semibold ${mono} ${a?.correct ? 'bg-success-soft text-success' : a && a.choice !== null ? 'bg-danger-soft text-danger' : 'bg-inset text-fg-subtle'}`}>
                  {a?.correct ? `+${a.points}` : a && a.choice !== null ? 'wrong' : a ? 'missed' : 'not played'}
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

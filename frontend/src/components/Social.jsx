import { Link } from 'react-router-dom'
import { Crown, Users } from 'lucide-react'
import Avatar from './ui/Avatar'
import { timeAgo } from '../utils/timeAgo'
import { taskPath } from '../utils/languageRoutes'

const mono = 'font-mono tabular-nums'
const panel = 'rounded-2xl border border-line bg-surface'

/** A few faces stacked on top of each other. */
export function Faces({ people, size = 'size-6 text-[8.5px] tracking-tight' }) {
  return (
    <span className="flex -space-x-1" aria-hidden="true">
      {people.map((p, i) => (
        <span key={p.id} className="rounded-full ring-2 ring-surface" style={{ zIndex: people.length - i }}>
          <Avatar name={p.name} src={p.avatarUrl} className={size} />
        </span>
      ))}
    </span>
  )
}

const MEDALS = ['🥇', '🥈', '🥉']

function BoardRow({ person, total, me }) {
  const medal = MEDALS[person.rank - 1]
  return (
    <li className={`flex items-center gap-2.5 rounded-lg px-2 py-1.5 ${me ? 'bg-surface-2' : ''}`}>
      <span className={`w-5 shrink-0 text-center text-fg-subtle ${medal ? 'text-[15px]' : `text-[12px] ${mono}`}`}>{medal ?? person.rank}</span>
      <Avatar name={person.name} src={person.avatarUrl} className="size-7 text-[10px]" />
      <span className="min-w-0 flex-1 truncate text-[13px] text-fg">{me ? 'You' : person.name}</span>
      <span className={`shrink-0 text-[12px] ${mono} ${person.solved >= total ? 'text-success' : 'text-fg-subtle'}`}>{person.solved}/{total}</span>
    </li>
  )
}

/** The topic's own small leaderboard, with your row even when you are not in the top five. */
export function TopicBoard({ social, total, meId, me, title = 'Top in this topic' }) {
  const inTop = social.top.some((p) => p.id === meId)
  return (
    <section aria-label={title} className={`p-4 ${panel}`}>
      <div className="flex items-center justify-between gap-3 px-1">
        <h3 className="flex items-center gap-1.5 text-[13px] font-medium text-fg"><Crown className="size-4 text-warn" aria-hidden="true" />{title}</h3>
        <span className="inline-flex items-center gap-1 text-[11.5px] text-fg-subtle tabular-nums"><Users className="size-3.5" aria-hidden="true" />{social.learners}</span>
      </div>
      {social.top.length === 0 ? (
        <p className="mt-3 rounded-lg bg-inset px-3 py-3 text-[12.5px] text-fg-muted">Nobody is on the board yet. <span className="font-medium text-fg">Solve one question to take #1.</span></p>
      ) : (
        <ol className="mt-2.5 space-y-0.5">
          {social.top.map((p) => <BoardRow key={p.id} person={p} total={total} me={p.id === meId} />)}
          {!inTop && social.me && (
            <>
              <li className="px-2 text-center text-[11px] leading-3 text-fg-subtle" aria-hidden="true">⋯</li>
              <BoardRow person={{ id: meId, name: me?.name ?? 'You', avatarUrl: me?.avatarUrl ?? null, rank: social.me.rank, solved: social.me.solved }} total={total} me />
            </>
          )}
        </ol>
      )}
      {!social.me && social.top.length > 0 && (
        <p className="mt-2.5 px-1 text-[12px] text-fg-subtle">Solve a question to join the board.</p>
      )}
    </section>
  )
}

/** The latest solves in this topic by other people, newest first. */
export function JustSolved({ recent, language, meId }) {
  return (
    <section aria-label="Just solved" className={`p-4 ${panel}`}>
      <h3 className="flex items-center gap-2 px-1 text-[13px] font-medium text-fg">
        <span className="relative flex size-2" aria-hidden="true">
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-60 motion-reduce:animate-none" />
          <span className="relative inline-flex size-2 rounded-full bg-success" />
        </span>
        Just solved
      </h3>
      <ul className="mt-2.5 space-y-0.5">
        {recent.map((r) => (
          <li key={`${r.id}-${r.slug}`}>
            <Link to={taskPath(language, r.slug)} className="flex items-center gap-2.5 rounded-lg px-1 py-1.5 transition-colors hover:bg-surface-2">
              <Avatar name={r.name} src={r.avatarUrl} className="size-7 text-[10px]" />
              <span className="min-w-0 flex-1 text-[12.5px] leading-snug">
                <span className="block truncate text-fg"><span className="font-medium">{r.id === meId ? 'You' : r.name.split(' ')[0]}</span> <span className="text-fg-muted">solved</span></span>
                <span className="block truncate text-fg-subtle">{r.title}</span>
              </span>
              <time dateTime={r.at} className="shrink-0 text-[11px] text-fg-subtle">{timeAgo(r.at)}</time>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

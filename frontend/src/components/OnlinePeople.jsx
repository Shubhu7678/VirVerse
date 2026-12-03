import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, X } from 'lucide-react'
import Avatar from './ui/Avatar'

const LANGUAGE_TAGS = { c: 'C', javascript: 'JS', python: 'Python', html: 'HTML' }

/** "Solving “Sum of two numbers”", with a link to the same page for learning pages. */
export function Doing({ doing, onNavigate, className = '' }) {
  if (!doing) return <span className={`text-fg-subtle ${className}`}>Online</span>
  return (
    <span className={`flex min-w-0 items-center gap-1.5 ${className}`}>
      {doing.language && LANGUAGE_TAGS[doing.language] && (
        <span className="shrink-0 rounded border border-line px-1 font-mono text-[10px] leading-4 text-fg-muted">{LANGUAGE_TAGS[doing.language]}</span>
      )}
      {doing.to ? (
        <Link to={doing.to} onClick={onNavigate} className="group/doing inline-flex min-w-0 items-center gap-0.5 text-fg-muted hover:text-fg" title={`Open: ${doing.text}`}>
          <span className="truncate">{doing.text}</span>
          <ArrowUpRight className="size-3 shrink-0 opacity-0 transition-opacity group-hover/doing:opacity-100" aria-hidden="true" />
        </Link>
      ) : (
        <span className="truncate text-fg-subtle">{doing.text}</span>
      )}
    </span>
  )
}

/** One person: photo with a green dot, name, and what they are doing. */
export function PersonRow({ person, me, onNavigate }) {
  return (
    <li className="flex items-center gap-3 rounded-xl px-2.5 py-2 transition-colors hover:bg-surface-2">
      <Link to={me ? '/profile' : `/u/${person.id}`} onClick={onNavigate} className="relative shrink-0 rounded-full" aria-label={`${me ? 'Your' : `${person.name}'s`} profile`}>
        <Avatar name={person.name} src={person.avatarUrl} className="size-9 text-xs" />
        <span className="absolute -right-0.5 -bottom-0.5 size-3 rounded-full border-2 border-surface bg-success" aria-hidden="true" />
      </Link>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13.5px] font-medium text-fg">
          <Link to={me ? '/profile' : `/u/${person.id}`} onClick={onNavigate} className="hover:underline">{person.name}</Link>
          {me && <span className="ml-1.5 text-xs font-normal text-fg-subtle">You</span>}
        </p>
        <Doing doing={person.doing} onNavigate={onNavigate} className="text-[12.5px]" />
      </div>
    </li>
  )
}

/**
 * The top bar's "N online" button, on every page. It opens a list of who is online and what each person is
 * learning right now.
 */
export default function OnlinePeople({ presence, meId }) {
  const [open, setOpen] = useState(false)
  const box = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false) }
    const onClick = (e) => { if (!box.current?.contains(e.target)) setOpen(false) }
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onClick)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onClick)
    }
  }, [open])

  if (!presence) return null
  const people = presence.people ?? []
  // You first, then everyone else in the order the server sent (most recently active first).
  const sorted = [...people.filter((p) => String(p.id) === meId), ...people.filter((p) => String(p.id) !== meId)]
  const faces = sorted.filter((p) => String(p.id) !== meId).slice(0, 3)
  const hidden = presence.online - people.length
  const close = () => setOpen(false)

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={`${presence.online} ${presence.online === 1 ? 'person' : 'people'} online. See who is learning what`}
        className={`flex h-10 items-center gap-2 rounded-full border pr-3 pl-2.5 text-[13px] transition-colors sm:h-8 ${open ? 'border-line-strong bg-surface-2 text-fg' : 'border-line text-fg-muted hover:border-line-strong hover:bg-surface-2 hover:text-fg'}`}
      >
        <span className="relative flex size-2" aria-hidden="true">
          {presence.online > 0 && <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-50 motion-reduce:animate-none" />}
          <span className={`relative inline-flex size-2 rounded-full ${presence.online ? 'bg-success' : 'bg-line-strong'}`} />
        </span>
        {faces.length > 0 && (
          <span className="hidden -space-x-1.5 sm:flex" aria-hidden="true">
            {faces.map((p) => <span key={p.id} className="rounded-full ring-2 ring-bg"><Avatar name={p.name} src={p.avatarUrl} className="size-5 text-[8px]" /></span>)}
          </span>
        )}
        <span className="tabular-nums"><span className="font-semibold text-fg">{presence.online}</span><span className="max-sm:hidden"> online</span></span>
      </button>

      {open && (
        <div role="dialog" aria-label="Who is online" className="animate-pop fixed inset-x-3 top-16 z-50 flex max-h-[min(32rem,calc(100dvh-5rem))] flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-pop sm:absolute sm:inset-x-auto sm:top-full sm:right-0 sm:mt-2 sm:w-[24rem]">
          <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
            <div>
              <h2 className="text-[15px] font-semibold tracking-tight text-fg">Learning right now</h2>
              <p className="text-xs text-fg-subtle tabular-nums">{presence.online} online · {presence.members} members</p>
            </div>
            <button type="button" onClick={close} aria-label="Close" className="grid size-8 place-items-center rounded-full text-fg-subtle transition-colors hover:bg-surface-2 hover:text-fg"><X className="size-4" aria-hidden="true" /></button>
          </div>
          {sorted.length === 0 ? (
            <p className="px-4 py-6 text-center text-[13px] text-fg-subtle">Nobody else is online right now.</p>
          ) : (
            <ul className="min-h-0 flex-1 overflow-y-auto p-1.5">
              {sorted.map((p) => <PersonRow key={p.id} person={p} me={String(p.id) === meId} onNavigate={close} />)}
            </ul>
          )}
          <div className="flex items-center justify-between gap-3 border-t border-line px-4 py-2.5 text-xs text-fg-subtle">
            <span>{hidden > 0 ? `and ${hidden} more` : 'Updates every 30 seconds'}</span>
            <Link to="/chat" onClick={close} className="font-medium text-fg-muted hover:text-fg">Say hi in the chat →</Link>
          </div>
        </div>
      )}
    </div>
  )
}

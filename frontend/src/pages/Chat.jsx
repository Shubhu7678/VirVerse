import { Link } from 'react-router-dom'
import PlanBadge from '../components/PlanBadge'
import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ArrowDown, Ban, ChevronDown, ImagePlus, Info, LayoutGrid, Search, Send, Smile, SmilePlus, Trash2, X } from 'lucide-react'
import { chatImageSrc, deleteChatMessage, muteChatUser, reactToMessage, sendChat, uploadChatImage } from '../api/chat'
import { getErrorMessage } from '../api/client'
import { useAuth } from '../context/AuthContext'
import useChat from '../hooks/useChat'
import usePresence from '../hooks/usePresence'
import Avatar from '../components/ui/Avatar'
import Confetti from '../components/Confetti'
import { useToast } from '../components/ui/Toast'
import { ErrorBlock } from '../components/States'
import { PersonRow } from '../components/OnlinePeople'

const MAX_LENGTH = 300
const MAX_IMAGE_BYTES = 5 * 1024 * 1024
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
const mono = 'font-mono tabular-nums'
const card = 'rounded-2xl border border-line bg-surface'
// Messages from one person within this long of each other are grouped under one name and avatar.
const GROUP_MS = 5 * 60 * 1000
const KEEP_NOTE = 'Recent messages stay while people are talking. After 30 quiet minutes only the last 20 remain.'

const EMOJIS = ['👍', '🙌', '🎉', '🔥', '💡', '🤔', '😅', '❤️', '😂', '🙏', '✅', '👀']
const REACTIONS = ['👍', '🔥', '😂', '🎉', '💡', '❤️']
// One tap sends these as a big sticker-style message.
const STICKERS = ['🔥', '🎉', '👏', '😂', '💯', '🚀']
const CELEBRATE = new Set(['🎉', '🚀'])

// Each channel has its own emoji, so you can tell the rooms apart at a glance.
const CHANNELS = [
  { value: 'doubts', label: 'Doubts', emoji: '🤔', short: 'Doubts', hint: 'Stuck on a question? Ask here.' },
  { value: 'discussion', label: 'Discussion', emoji: '💬', short: 'Chat', hint: 'Ideas, concepts and general talk.' },
  { value: 'help', label: 'Help', emoji: '🆘', short: 'Help', hint: 'Help with the site or your account.' },
  { value: 'announcements', label: 'Announcements', emoji: '📣', short: 'News', hint: 'News from the VirVerse team.' },
]
const ALL = { value: '', label: 'All channels', short: 'All', emoji: null, hint: 'Every message from every channel.' }
const channelOf = (value) => CHANNELS.find((c) => c.value === value) ?? CHANNELS[1]
const channelKey = (message) => message.channel ?? 'discussion'

const GUIDES = [
  { title: 'Community guidelines', lines: ['Be kind. Everyone here is learning.', 'Keep messages about coding and learning.', 'No links, spam or sharing personal details.', 'Admins can remove messages and mute people who break these rules.'] },
  { title: 'How to get help effectively', lines: ['Say which question or topic you are on.', 'Describe what you expected and what happened instead.', 'Paste the error message, not a screenshot of it.', 'Say what you already tried. Thank people who help.'] },
]

const TIPS = [
  'Read the error message from the top. The first line usually tells you what is wrong.',
  'Stuck for 10 minutes? Explain the problem out loud. It often fixes itself.',
  'Print the value of a variable to see what your code is really doing.',
  'Small steps win. Run your code after every few lines, not at the end.',
  'Everyone writes bugs. Good programmers just find them faster.',
  'Solve one question a day. A 7-day streak beats a 7-hour cram.',
  'Ask for help with what you tried, not just "it does not work".',
]

const clock = (iso) => new Date(iso).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
const dayOf = (iso) => new Date(iso).toDateString()

function dayLabel(iso) {
  const d = new Date(iso)
  const today = new Date()
  const yesterday = new Date(today)
  yesterday.setDate(today.getDate() - 1)
  if (d.toDateString() === today.toDateString()) return 'Today'
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday'
  return d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' })
}

// Channel list times: a clock time today, "Yesterday", then a short date.
function shortWhen(iso) {
  const label = dayLabel(iso)
  if (label === 'Today') return clock(iso)
  if (label === 'Yesterday') return label
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
}

// A message made only of emoji is shown big, like a sticker.
const isSticker = (text) => {
  // Joiners and variation selectors are part of an emoji, so they are removed before checking what is left.
  const bare = text.replace(/\u{200D}|\u{FE0F}|\s/gu, '')
  return bare.length > 0 && /^\p{Extended_Pictographic}+$/u.test(bare) && [...bare].length <= 6
}

function ChannelIcon({ item, className = 'size-11 text-xl' }) {
  return (
    <span className={`grid shrink-0 place-items-center rounded-full border border-line bg-surface-2 ${className}`} aria-hidden="true">
      {item.emoji ?? <LayoutGrid className="size-[45%] text-fg-muted" />}
    </span>
  )
}

function ReactionChips({ message, canReact, onReact, mine }) {
  if (!message.reactions.length) return null
  return (
    <div className={`-mt-1.5 flex flex-wrap gap-1 px-2 ${mine ? 'justify-end' : ''}`}>
      {message.reactions.map((r) => (
        <button
          key={`${r.emoji}-${r.count}`}
          type="button"
          disabled={!canReact}
          onClick={() => onReact(message, r.emoji)}
          aria-pressed={r.mine}
          aria-label={`${r.emoji} ${r.count}`}
          className={`chat-bump relative inline-flex h-6 items-center gap-1 rounded-full border px-2 text-xs shadow-sm transition-colors ${r.mine ? 'border-fg bg-surface text-fg' : 'border-line bg-surface text-fg-muted hover:border-line-strong'}`}
        >
          <span className="text-[13px] leading-none">{r.emoji}</span><span className={mono}>{r.count}</span>
        </button>
      ))}
    </div>
  )
}

const actionButton = 'grid size-8 place-items-center rounded-full text-fg-subtle transition-colors hover:bg-surface-2 hover:text-fg sm:size-7'

/** React, mute and delete: beside the bubble, shown on hover, or after tapping the message on touch screens. */
function MessageActions({ message, mine, admin, canReact, onReact, onMute, onDelete }) {
  const [picking, setPicking] = useState(false)
  if (!canReact && !mine && !admin) return null
  return (
    <div className={`relative flex shrink-0 items-center self-center opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 ${picking ? 'opacity-100' : ''} ${mine ? 'flex-row-reverse' : ''}`}>
      {canReact && (
        <button type="button" onClick={() => setPicking((open) => !open)} aria-expanded={picking} aria-label="Add a reaction" title="React" className={actionButton}>
          <SmilePlus className="size-3.5" aria-hidden="true" />
        </button>
      )}
      {admin && !mine && (
        <button type="button" onClick={() => onMute(message)} aria-label={`Mute ${message.name} for an hour`} title="Mute for 1 hour" className={actionButton}>
          <Ban className="size-3.5" aria-hidden="true" />
        </button>
      )}
      {(mine || admin) && (
        <button type="button" onClick={() => onDelete(message)} aria-label="Delete message" title="Delete message" className={`${actionButton} hover:text-danger`}>
          <Trash2 className="size-3.5" aria-hidden="true" />
        </button>
      )}
      {picking && (
        <div role="group" aria-label="Pick a reaction" className={`chat-in absolute bottom-full z-20 mb-1 flex gap-0.5 rounded-full border border-line bg-surface p-1 shadow-pop ${mine ? 'right-0' : 'left-0'}`}>
          {REACTIONS.map((emoji) => (
            <button key={emoji} type="button" onClick={() => { setPicking(false); onReact(message, emoji) }} aria-label={`React with ${emoji}`} className="grid size-9 place-items-center rounded-full text-xl transition-transform hover:scale-125 hover:bg-inset">{emoji}</button>
          ))}
        </div>
      )}
    </div>
  )
}

function Message({ message, mine, admin, canReact, showChannel, first, onDelete, onMute, onReact, onImageLoad }) {
  const sticker = isSticker(message.text) && !message.imageUrl
  const announcement = message.channel === 'announcements'
  const channel = channelOf(message.channel)
  const profile = mine ? '/profile' : `/u/${message.userId}`

  const time = (
    <time dateTime={message.createdAt} title={new Date(message.createdAt).toLocaleString()} className={`text-[11px] leading-none whitespace-nowrap ${mono} ${mine && !sticker ? 'text-bg/60' : 'text-fg-subtle'}`}>
      {clock(message.createdAt)}
    </time>
  )

  // Name, plan and channel: on the first message of a group only.
  const header = first && (!mine || showChannel) && (
    <p className={`mb-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[12.5px] ${mine ? 'justify-end' : ''}`}>
      {!mine && (message.role === 'admin'
        ? <span className="font-semibold text-fg">{message.name}</span>
        : <Link to={profile} className="font-semibold text-fg hover:underline">{message.name}</Link>)}
      {!mine && <PlanBadge tier={message.tier} compact />}
      {!mine && message.role === 'admin' && <span className="rounded-full border border-line-strong px-1.5 py-px text-[10.5px] font-medium text-fg">Admin</span>}
      {showChannel && <span className={`rounded-full px-1.5 py-px text-[10.5px] ${mine && !sticker ? 'bg-bg/15 text-bg/80' : 'bg-inset text-fg-muted'}`}>{channel.emoji} {channel.label}</span>}
    </p>
  )

  const bubble = mine
    ? 'bg-fg text-bg'
    : announcement
      ? 'border border-line-strong bg-surface text-fg shadow-sm'
      : 'border border-line bg-surface text-fg shadow-sm'
  const corner = first ? (mine ? 'rounded-tr-md' : 'rounded-tl-md') : ''

  return (
    <li tabIndex={-1} className={`chat-in group flex items-start gap-2 px-3 outline-none sm:px-6 ${first ? 'mt-3' : 'mt-0.5'} ${mine ? 'flex-row-reverse' : ''}`}>
      {!mine && (first
        ? (message.role === 'admin'
          ? <Avatar name={message.name} src={message.avatarUrl} className="mt-0.5 size-8 text-[11px]" />
          : <Link to={profile} className="mt-0.5 shrink-0 rounded-full" aria-label={`Open ${message.name}'s profile`}><Avatar name={message.name} src={message.avatarUrl} className="size-8 text-[11px]" /></Link>)
        : <span className="w-8 shrink-0" aria-hidden="true" />)}

      <div className={`flex min-w-0 max-w-[82%] flex-col sm:max-w-[min(40rem,72%)] ${mine ? 'items-end' : 'items-start'}`}>
        {mine && <span className="sr-only">You:</span>}
        {sticker ? (
          <div className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
            {header}
            <p className="text-5xl leading-none" aria-label={message.text}>{message.text}</p>
            <span className="mt-1.5">{time}</span>
          </div>
        ) : (
          <div className={`min-w-0 rounded-2xl px-3 pt-2 pb-1.5 text-[14.5px] leading-snug ${bubble} ${corner}`}>
            {header}
            {message.imageUrl && (
              <a href={message.imageUrl} target="_blank" rel="noopener noreferrer" className="-mx-1.5 mb-1.5 block">
                <img src={chatImageSrc(message.imageUrl)} onLoad={onImageLoad} loading="lazy" alt={`Image posted by ${message.name}`} className="max-h-80 max-w-full rounded-xl" />
              </a>
            )}
            {message.text ? (
              <p className="break-words whitespace-pre-wrap">
                {announcement && <span className="mr-1.5" aria-hidden="true">📣</span>}
                {message.text}
                {/* Floated so the time sits at the end of the last line, as in messaging apps. */}
                <span className="float-right mt-1.5 ml-3">{time}</span>
              </p>
            ) : (
              <p className="text-right">{time}</p>
            )}
          </div>
        )}
        <ReactionChips message={message} canReact={canReact} onReact={onReact} mine={mine} />
      </div>

      <MessageActions message={message} mine={mine} admin={admin} canReact={canReact} onReact={onReact} onMute={onMute} onDelete={onDelete} />
    </li>
  )
}

function DayDivider({ iso }) {
  return (
    <li className="mt-5 mb-1 flex justify-center" role="separator" aria-label={dayLabel(iso)}>
      <span className="rounded-full border border-line bg-surface/90 px-3 py-1 text-[11.5px] font-medium text-fg-muted shadow-sm backdrop-blur">{dayLabel(iso)}</span>
    </li>
  )
}

function ChannelRow({ item, active, last, unread, meId, onPick }) {
  const who = last && (String(last.userId) === meId ? 'You' : last.name.trim().split(/\s+/)[0])
  const preview = last ? `${who}: ${last.text || '📷 Photo'}` : item.hint
  return (
    <li>
      <button
        type="button"
        aria-pressed={active}
        onClick={() => onPick(item.value)}
        className={`relative flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-fg ${active ? 'bg-inset' : 'hover:bg-surface-2'}`}
      >
        {active && <span className="absolute top-2.5 bottom-2.5 left-0 w-[3px] rounded-full bg-fg" aria-hidden="true" />}
        <ChannelIcon item={item} className={`size-10 text-lg ${active ? 'border-line-strong bg-surface' : ''}`} />
        <span className="min-w-0 flex-1">
          <span className="flex items-center justify-between gap-2">
            <span className={`truncate text-[14px] ${active || unread ? 'font-semibold text-fg' : 'font-medium text-fg'}`}>{item.label}</span>
            {last && <time dateTime={last.createdAt} className={`shrink-0 text-[11px] ${unread ? 'font-semibold text-fg' : 'text-fg-subtle'} ${mono}`}>{shortWhen(last.createdAt)}</time>}
          </span>
          <span className="flex items-center gap-2">
            <span className={`min-w-0 flex-1 truncate text-[12.5px] ${unread ? 'text-fg-muted' : 'text-fg-subtle'}`}>{preview}</span>
            {unread > 0 && (
              <span className={`grid h-[18px] min-w-[18px] shrink-0 place-items-center rounded-full bg-cta px-1 text-[10.5px] font-semibold text-cta-fg ${mono}`} aria-label={`${unread} new`}>{unread > 99 ? '99+' : unread}</span>
            )}
          </span>
        </span>
      </button>
    </li>
  )
}

/** Who is on the site now, under the channel list. */
function OnlineNow({ presence, meId }) {
  const people = presence?.people ?? []
  return (
    <section aria-label="Online now" className="mt-3 border-t border-line px-2 pt-3">
      <h2 className="flex items-center justify-between px-2.5 pb-1.5 text-xs font-medium text-fg-subtle">
        <span className="flex items-center gap-1.5">
          <span className={`size-1.5 rounded-full ${presence?.online ? 'bg-success' : 'bg-line-strong'}`} aria-hidden="true" />
          Online now
        </span>
        <span className={mono}>{presence ? presence.online : ''}</span>
      </h2>
      {people.length === 0 ? (
        <p className="px-2.5 py-1.5 text-[12.5px] leading-relaxed text-fg-subtle">{presence ? 'Nobody else is here right now. Your message will be waiting for them.' : 'Loading…'}</p>
      ) : (
        <ul>
          {people.map((p) => <PersonRow key={p.id} person={p} me={String(p.id) === meId} />)}
        </ul>
      )}
    </section>
  )
}

function CommunityCard({ presence }) {
  const stats = [
    ['👥', 'Members', presence ? presence.members : '–'],
    ['🟢', 'Online', presence ? presence.online : '–'],
    ['💬', 'Channels', CHANNELS.length],
  ]
  return (
    <section aria-label="About the community" className="text-center">
      <span className="mx-auto grid size-20 place-items-center rounded-full border border-line bg-surface-2 text-4xl" aria-hidden="true">🎓</span>
      <h3 className="mt-3 text-lg font-semibold tracking-tight text-fg">VirVerse Community</h3>
      <p className="mt-0.5 text-[13px] text-fg-muted">Learn, laugh and level up together.</p>
      <dl className="mt-4 grid grid-cols-3 gap-2">
        {stats.map(([emoji, label, value]) => (
          <div key={label} className="rounded-xl border border-line px-2 py-2.5">
            <dt className="text-base leading-none" aria-hidden="true">{emoji}</dt>
            <dd className={`mt-1.5 text-lg font-semibold tracking-tight text-fg ${mono}`}>{value}</dd>
            <dd className="text-[11px] text-fg-subtle">{label}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

function TipCard() {
  // Picked once per day, so it stays steady while the page re-renders.
  const [tip] = useState(() => TIPS[Math.floor(Date.now() / 86400000) % TIPS.length])
  return (
    <section aria-label="Tip of the day" className="rounded-2xl border border-line bg-surface-2 p-4">
      <p className="flex items-center gap-2 text-[13px] font-semibold text-fg"><span className="text-lg" aria-hidden="true">💡</span> Tip of the day</p>
      <p className="mt-1.5 text-[13px] leading-relaxed text-fg-muted">{tip}</p>
    </section>
  )
}

function Pinned() {
  return (
    <section aria-label="Pinned" className={`overflow-hidden ${card}`}>
      <h3 className="flex items-center gap-2 px-4 pt-3.5 pb-2 text-sm font-semibold text-fg"><span aria-hidden="true">📌</span> Pinned</h3>
      <div className="divide-y divide-line border-t border-line">
        {GUIDES.map((guide) => (
          <details key={guide.title} className="group/guide">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-[13px] text-fg transition-colors hover:bg-surface-2 [&::-webkit-details-marker]:hidden">
              {guide.title}
              <ChevronDown className="size-3.5 text-fg-subtle transition-transform group-open/guide:rotate-180" aria-hidden="true" />
            </summary>
            <ul className="space-y-1.5 px-4 pb-4 text-xs text-fg-muted">
              {guide.lines.map((line) => <li key={line} className="flex gap-2"><span className="mt-1.5 size-1 shrink-0 rounded-full bg-line-strong" aria-hidden="true" />{line}</li>)}
            </ul>
          </details>
        ))}
      </div>
    </section>
  )
}

const iconButton = 'grid size-10 shrink-0 place-items-center rounded-full text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg'

export default function Chat() {
  const { user } = useAuth()
  const toast = useToast()
  const { messages, loading, error, refresh } = useChat()
  const presence = usePresence()
  const [channel, setChannel] = useState('')
  const [query, setQuery] = useState('')
  const [text, setText] = useState('')
  const [emojiOpen, setEmojiOpen] = useState(false)
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState('')
  const [file, setFile] = useState(null)
  const [preview, setPreview] = useState('')
  const [dragging, setDragging] = useState(false)
  const [party, setParty] = useState(0)
  // Phones: the search box is tucked away until asked for.
  const [searchOpen, setSearchOpen] = useState(false)
  // Wide screens show the community panel on the right; smaller ones open it as a sheet.
  const [infoOpen, setInfoOpen] = useState(() => typeof window !== 'undefined' && window.innerWidth >= 1440)
  // Messages that arrived while you were reading further up.
  const [newCount, setNewCount] = useState(0)
  // Per channel, the newest message time you have seen. Unread counts are what came after it.
  const [seenAt, setSeenAt] = useState({})
  const baseline = useRef(null)
  const seen = useRef(0)
  const fileInput = useRef(null)
  const scroller = useRef(null)
  const sideSearch = useRef(null)
  const topSearch = useRef(null)
  const input = useRef(null)
  const stuckToBottom = useRef(true)
  const meId = String(user.id)
  const canWrite = !user.isDemo
  // Messages go to the channel that is open; from "All channels" they go to Discussion.
  const postTo = channel || 'discussion'
  // Only admins write in Announcements; everyone else reads it.
  const canPostHere = canWrite && (postTo !== 'announcements' || user.isAdmin)

  const shown = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return messages.filter((m) => (!channel || channelKey(m) === channel) && (!needle || m.text.toLowerCase().includes(needle) || m.name.toLowerCase().includes(needle)))
  }, [messages, channel, query])

  const lastByChannel = useMemo(() => {
    const map = {}
    for (const m of messages) map[channelKey(m)] = m
    return map
  }, [messages])

  // Everything already there when the page opened counts as seen; only what arrives later is "new".
  if (baseline.current === null && !loading) baseline.current = messages.at(-1)?.createdAt ?? ''
  const unread = useMemo(() => {
    const counts = {}
    for (const c of CHANNELS) {
      if (!channel || channel === c.value) { counts[c.value] = 0; continue }
      const since = seenAt[c.value] ?? baseline.current ?? ''
      counts[c.value] = messages.filter((m) => channelKey(m) === c.value && String(m.userId) !== meId && m.createdAt > since).length
    }
    return counts
  }, [messages, channel, seenAt, meId, loading])

  // Whatever is on screen is seen: remember the newest message of the channels being viewed.
  useEffect(() => {
    const viewed = channel ? [channel] : CHANNELS.map((c) => c.value)
    setSeenAt((current) => {
      let changed = false
      const next = { ...current }
      for (const value of viewed) {
        const newest = lastByChannel[value]?.createdAt
        if (newest && newest !== current[value]) { next[value] = newest; changed = true }
      }
      return changed ? next : current
    })
  }, [channel, lastByChannel])

  // Follow new messages only while the reader is already at the bottom, so reading older ones is not interrupted.
  useEffect(() => {
    const el = scroller.current
    if (el && stuckToBottom.current) {
      el.scrollTop = el.scrollHeight
      // Layout (fonts, images) can settle a frame later; settle to the bottom again.
      requestAnimationFrame(() => { if (stuckToBottom.current) el.scrollTop = el.scrollHeight })
    } else if (seen.current > 0 && shown.length > seen.current) setNewCount((n) => n + shown.length - seen.current)
    seen.current = shown.length
  }, [shown])

  // Escape closes the community sheet on phones and the emoji panel.
  useEffect(() => {
    if (!infoOpen && !emojiOpen) return undefined
    const onKey = (e) => {
      if (e.key !== 'Escape') return
      if (emojiOpen) setEmojiOpen(false)
      else if (window.innerWidth < 1024) setInfoOpen(false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [infoOpen, emojiOpen])

  useEffect(() => {
    // "/" jumps to the chat search (Ctrl or Cmd + K is the page search in the sidebar).
    const onKey = (e) => {
      const typing = /^(input|textarea|select)$/i.test(e.target?.tagName ?? '') || e.target?.isContentEditable
      if (e.key !== '/' || typing || e.metaKey || e.ctrlKey) return
      e.preventDefault()
      if (sideSearch.current?.offsetParent) sideSearch.current.focus()
      else { setSearchOpen(true); requestAnimationFrame(() => topSearch.current?.focus()) }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    if (!party) return undefined
    const timer = setTimeout(() => setParty(0), 1400)
    return () => clearTimeout(timer)
  }, [party])

  const keepAtBottom = () => {
    const el = scroller.current
    if (el && stuckToBottom.current) el.scrollTop = el.scrollHeight
  }
  const onScroll = () => {
    const el = scroller.current
    stuckToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 48
    if (stuckToBottom.current && newCount) setNewCount(0)
  }
  const jumpToLatest = () => {
    const el = scroller.current
    stuckToBottom.current = true
    setNewCount(0)
    el?.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
  }

  const pickChannel = (value) => {
    stuckToBottom.current = true
    seen.current = 0
    setChannel(value)
    setNewCount(0)
  }

  const clearFile = () => {
    setFile(null)
    setPreview((url) => { if (url) URL.revokeObjectURL(url); return '' })
    if (fileInput.current) fileInput.current.value = ''
  }

  // Shared by the file picker, pasting a screenshot and dragging a file in. Admins only.
  const acceptFile = (picked) => {
    if (!picked || !user.isAdmin || !canWrite) return
    if (!IMAGE_TYPES.includes(picked.type)) { setSendError('Choose a JPG, PNG, WebP or GIF image.'); return }
    if (picked.size > MAX_IMAGE_BYTES) { setSendError('Images can be up to 5 MB.'); return }
    setSendError('')
    setPreview((url) => { if (url) URL.revokeObjectURL(url); return URL.createObjectURL(picked) })
    setFile(picked)
  }
  const pickFile = (e) => { acceptFile(e.target.files?.[0]); e.target.value = '' }
  const onPaste = (e) => {
    const image = [...(e.clipboardData?.files ?? [])].find((f) => f.type.startsWith('image/'))
    if (!image || !user.isAdmin) return
    e.preventDefault()
    acceptFile(image)
  }
  const onDrop = (e) => {
    setDragging(false)
    const image = [...(e.dataTransfer?.files ?? [])].find((f) => f.type.startsWith('image/'))
    if (!image || !user.isAdmin) return
    e.preventDefault()
    acceptFile(image)
  }

  const post = async (value, withFile) => {
    if (sending) return
    setSending(true)
    setSendError('')
    try {
      const image = withFile ? await uploadChatImage(withFile) : null
      await sendChat(value, postTo, image)
      if (CELEBRATE.has(value)) setParty((n) => n + 1)
      stuckToBottom.current = true
      refresh()
      return true
    } catch (err) {
      setSendError(err.response || err.request ? getErrorMessage(err, 'Could not send your message') : err.message)
      return false
    } finally {
      setSending(false)
    }
  }

  const submit = async (e) => {
    e.preventDefault()
    const value = text.trim()
    if (!value && !file) return
    if (await post(value, file)) { clearFile(); setText(''); setEmojiOpen(false) }
  }

  const addEmoji = (emoji) => {
    setText((current) => (current + emoji).slice(0, MAX_LENGTH))
    input.current?.focus()
  }

  const remove = async (message) => {
    try { await deleteChatMessage(message.id); refresh() } catch (err) { toast.error(getErrorMessage(err)) }
  }
  const mute = async (message) => {
    try { await muteChatUser(message.userId, 60); toast.success(`${message.name} is muted for an hour`) } catch (err) { toast.error(getErrorMessage(err)) }
  }
  const react = async (message, emoji) => {
    try { await reactToMessage(message.id, emoji); refresh() } catch (err) { toast.error(getErrorMessage(err)) }
  }

  const active = CHANNELS.find((c) => c.value === channel) ?? ALL
  const firstName = user.name?.trim().split(/\s+/)[0] || 'friend'
  const onlineLine = presence ? `${presence.online} online · ${presence.members} members` : 'Connecting…'
  const totalUnread = Object.values(unread).reduce((n, v) => n + v, 0)

  const community = (
    <>
      <CommunityCard presence={presence} />
      <TipCard />
      <Pinned />
      <p className="px-1 text-xs leading-relaxed text-fg-subtle">{KEEP_NOTE}</p>
    </>
  )

  const searchField = (ref, extra = '') => (
    <div className={`relative ${extra}`}>
      <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-fg-subtle" aria-hidden="true" />
      <input
        ref={ref}
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search messages"
        aria-label="Search messages"
        className="h-10 w-full rounded-full border border-transparent bg-surface-2 pr-10 pl-10 text-base text-fg outline-none transition-colors placeholder:text-fg-subtle hover:border-line focus-visible:border-line-strong sm:text-[13.5px]"
      />
      {query
        ? <button type="button" onClick={() => setQuery('')} aria-label="Clear search" className="absolute top-1/2 right-2 grid size-7 -translate-y-1/2 place-items-center rounded-full text-fg-subtle hover:bg-inset hover:text-fg"><X className="size-3.5" aria-hidden="true" /></button>
        : <kbd className="pointer-events-none absolute top-1/2 right-3.5 hidden -translate-y-1/2 rounded border border-line px-1 font-mono text-[10px] text-fg-subtle sm:block">/</kbd>}
    </div>
  )

  return (
    // Fills the window under the top bar, edge to edge, like a desktop messaging app.
    <div className="-m-4 flex h-[calc(100dvh-3.5rem)] overflow-hidden sm:-m-6 lg:-m-8">
      {/* Channel list: wide screens only. Phones get the chips row above the messages instead. */}
      <aside aria-label="Channels" className="hidden w-80 shrink-0 flex-col border-r border-line bg-surface lg:flex xl:w-[22rem]">
        <div className="flex h-16 shrink-0 items-center gap-3 border-b border-line pr-3 pl-5">
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-[17px] font-semibold tracking-tight text-fg">Community</h1>
            <p className="truncate text-xs text-fg-subtle tabular-nums">{presence ? `${presence.members} members · ${presence.online} online` : 'Connecting…'}</p>
          </div>
          <button type="button" onClick={() => setInfoOpen((v) => !v)} aria-pressed={infoOpen} aria-label="Community info" title="Community info" className={`${iconButton} ${infoOpen ? 'bg-inset text-fg' : ''}`}>
            <Info className="size-[18px]" aria-hidden="true" />
          </button>
        </div>
        <div className="shrink-0 px-3 pt-3 pb-2">{searchField(sideSearch)}</div>
        <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
          <ul aria-label="Channels" className="space-y-px">
            {[ALL, ...CHANNELS].map((item) => (
              <ChannelRow
                key={item.value}
                item={item}
                active={channel === item.value}
                last={item.value ? lastByChannel[item.value] : messages.at(-1)}
                unread={item.value ? unread[item.value] : 0}
                meId={meId}
                onPick={pickChannel}
              />
            ))}
          </ul>
          <OnlineNow presence={presence} meId={meId} />
        </div>
        <p className="shrink-0 border-t border-line px-5 py-2.5 text-[11px] leading-snug text-fg-subtle">Hey {firstName} <span className="chat-wave" aria-hidden="true">👋</span> be kind, ask freely, cheer others on.</p>
      </aside>

      {/* The conversation. */}
      <section
        aria-label="Chat"
        onDragOver={(e) => { if (user.isAdmin && e.dataTransfer?.types.includes('Files')) { e.preventDefault(); setDragging(true) } }}
        onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setDragging(false) }}
        onDrop={onDrop}
        className="relative flex min-w-0 flex-1 flex-col bg-bg"
      >
        {dragging && <div className="pointer-events-none absolute inset-0 z-30 grid place-items-center border-2 border-dashed border-fg bg-surface/90 text-sm font-medium text-fg">🖼️ Drop the image to attach it</div>}
        {party > 0 && <Confetti key={party} count={40} />}

        <header className="flex h-16 shrink-0 items-center gap-3 border-b border-line bg-surface px-3 sm:px-5">
          <ChannelIcon item={active} className="size-10 text-xl" />
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-[15px] font-semibold tracking-tight text-fg">
              <span className="lg:hidden">{active.value ? active.label : 'Community chat'}</span>
              <span className="max-lg:hidden">{active.label}</span>
            </h2>
            <p className="truncate text-xs text-fg-subtle">
              {query ? `${shown.length} ${shown.length === 1 ? 'message matches' : 'messages match'} “${query.trim()}”` : active.value ? active.hint : onlineLine}
            </p>
          </div>
          <button type="button" onClick={() => setSearchOpen((v) => !v)} aria-label="Search messages" aria-pressed={searchOpen} className={`${iconButton} lg:hidden ${searchOpen ? 'bg-inset text-fg' : ''}`}>
            <Search className="size-[18px]" aria-hidden="true" />
          </button>
          <button type="button" onClick={() => setInfoOpen((v) => !v)} aria-pressed={infoOpen} aria-label="Community info" title="Community info" className={`${iconButton} ${infoOpen ? 'lg:bg-inset lg:text-fg' : ''}`}>
            <Info className="size-[18px]" aria-hidden="true" />
          </button>
        </header>

        {/* Phones and tablets: search and channel chips under the header. */}
        {searchOpen && <div className="shrink-0 border-b border-line bg-surface px-3 py-2 lg:hidden">{searchField(topSearch)}</div>}
        <div role="group" aria-label="Channel" className="flex shrink-0 gap-1.5 overflow-x-auto border-b border-line bg-surface px-3 py-2 lg:hidden [scrollbar-width:none]">
          {[ALL, ...CHANNELS].map((c) => (
            <button key={c.value} type="button" aria-pressed={channel === c.value} onClick={() => pickChannel(c.value)} className={`relative inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-medium transition-colors ${channel === c.value ? 'border-fg bg-fg text-bg' : 'border-line bg-surface text-fg-muted hover:text-fg'}`}>
              {c.emoji ? <span aria-hidden="true">{c.emoji}</span> : <LayoutGrid className="size-3.5" aria-hidden="true" />}
              {c.value ? c.label : 'All'}
              {c.value && unread[c.value] > 0 && <span className={`grid h-4 min-w-4 place-items-center rounded-full bg-cta px-1 text-[10px] font-semibold text-cta-fg ${mono}`} aria-label={`${unread[c.value]} new`}>{unread[c.value]}</span>}
            </button>
          ))}
        </div>

        <div className="relative min-h-0 flex-1">
          <div
            ref={scroller}
            onScroll={onScroll}
            role="log"
            aria-live="polite"
            aria-label="Messages"
            className="h-full overflow-y-auto overscroll-contain pb-4"
            // A faint dot pattern, like a chat wallpaper.
            style={{ backgroundImage: 'radial-gradient(var(--line) 1px, transparent 1.2px)', backgroundSize: '20px 20px' }}
          >
            {loading && (
              <div className="space-y-3 p-6" role="status" aria-label="Loading messages">
                {[56, 40, 64].map((w, i) => <div key={w} className={`skeleton h-12 rounded-2xl ${i === 1 ? 'ml-auto' : ''}`} style={{ width: `${w}%` }} />)}
              </div>
            )}
            {!loading && error && messages.length === 0 && <div className="p-6"><ErrorBlock message={error} /></div>}
            {!loading && !(error && messages.length === 0) && shown.length === 0 && (
              <div className="grid h-full place-items-center px-6 text-center">
                <div className="rounded-3xl border border-line bg-surface px-10 py-8 shadow-sm">
                  <p className="text-6xl" style={{ animation: 'vv-float 3s ease-in-out infinite' }} aria-hidden="true">{query ? '🔎' : active.emoji ?? '🦊'}</p>
                  <p className="mt-4 text-base font-semibold text-fg">{query ? 'Nothing found' : 'It is quiet in here'}</p>
                  <p className="mt-1 max-w-xs text-sm text-fg-muted">{query ? 'Try a different word or clear the search.' : active.value ? `${active.hint} Be the first to write!` : 'Say hello and start the conversation!'}</p>
                  {!query && canWrite && (
                    <div className="mt-5 flex justify-center gap-2">
                      {['👋', '🔥', '🎉'].map((s) => (
                        <button key={s} type="button" disabled={sending} onClick={() => post(s)} aria-label={`Send ${s}`} className="grid size-11 place-items-center rounded-full border border-line bg-surface-2 text-xl transition-transform hover:-translate-y-0.5 hover:scale-110 disabled:opacity-40">{s}</button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
            <ul className="mx-auto max-w-5xl">
              {shown.map((m, i) => {
                const prev = shown[i - 1]
                const newDay = !prev || dayOf(prev.createdAt) !== dayOf(m.createdAt)
                const first = newDay || String(prev.userId) !== String(m.userId) || channelKey(prev) !== channelKey(m) || new Date(m.createdAt) - new Date(prev.createdAt) > GROUP_MS
                return [
                  newDay && <DayDivider key={`day-${m.id}`} iso={m.createdAt} />,
                  <Message key={m.id} message={m} first={first} mine={String(m.userId) === meId} admin={user.isAdmin} canReact={canWrite} showChannel={!channel} onDelete={remove} onMute={mute} onReact={react} onImageLoad={keepAtBottom} />,
                ]
              })}
            </ul>
          </div>
          {newCount > 0 && (
            <button type="button" onClick={jumpToLatest} className="chat-in absolute bottom-4 left-1/2 z-10 inline-flex h-9 -translate-x-1/2 items-center gap-1.5 rounded-full bg-cta px-4 text-[13px] font-medium text-cta-fg shadow-pop">
              <ArrowDown className="size-3.5" aria-hidden="true" /> {newCount} new {newCount === 1 ? 'message' : 'messages'}
            </button>
          )}
          {totalUnread > 0 && channel && (
            <button type="button" onClick={() => pickChannel('')} className="chat-in absolute top-3 right-4 z-10 hidden h-8 items-center gap-1.5 rounded-full border border-line bg-surface px-3 text-xs text-fg-muted shadow-sm hover:text-fg lg:inline-flex">
              <span className={`font-semibold text-fg ${mono}`}>{totalUnread}</span> new in other channels
            </button>
          )}
        </div>

        <form onSubmit={submit} className="relative shrink-0 border-t border-line bg-surface px-3 py-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] sm:px-5">
          {canPostHere ? (
            <>
              {emojiOpen && (
                <div className="chat-in absolute bottom-full left-3 z-20 mb-2 w-[min(23rem,calc(100%-1.5rem))] space-y-3 rounded-2xl border border-line bg-surface p-3 shadow-pop sm:left-5">
                  <div>
                    <p className="mb-2 text-xs text-fg-subtle">Quick send</p>
                    <div className="flex flex-wrap gap-2" role="group" aria-label="Quick stickers">
                      {STICKERS.map((sticker) => (
                        <button key={sticker} type="button" disabled={sending} onClick={() => { post(sticker); setEmojiOpen(false) }} aria-label={`Send ${sticker}`} className="grid size-12 place-items-center rounded-full border border-line bg-surface-2 text-2xl transition-transform hover:-translate-y-0.5 hover:scale-110 active:scale-95 disabled:opacity-40">{sticker}</button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="mb-1.5 text-xs text-fg-subtle">Add to your message</p>
                    <div className="grid grid-cols-6 gap-1" role="group" aria-label="Emoji">
                      {EMOJIS.map((emoji) => (
                        <button key={emoji} type="button" onClick={() => addEmoji(emoji)} aria-label={`Add ${emoji}`} className="grid h-11 place-items-center rounded-xl text-2xl transition-transform hover:scale-110 hover:bg-inset">{emoji}</button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
              {preview && (
                <div className="mb-2 flex items-center gap-3 rounded-2xl border border-line bg-surface-2 p-2">
                  <img src={preview} alt="Image to send" className="size-14 rounded-xl object-cover" />
                  <p className="min-w-0 flex-1 truncate text-xs text-fg-muted">{file.name}</p>
                  <button type="button" onClick={clearFile} aria-label="Remove image" className="grid size-7 place-items-center rounded-full text-fg-subtle transition-colors hover:bg-inset hover:text-fg"><X className="size-4" aria-hidden="true" /></button>
                </div>
              )}
              <div className="flex items-center gap-2">
                {/* One pill: emoji, the message, and (admins) an image. Sending goes to the open channel. */}
                <div className="flex h-11 min-w-0 flex-1 items-center rounded-full border border-transparent bg-surface-2 pr-1 pl-1 transition-colors focus-within:border-line-strong hover:border-line">
                  <button type="button" onClick={() => setEmojiOpen((open) => !open)} aria-expanded={emojiOpen} aria-label="Emoji and stickers" title="Emoji and stickers" className={`grid size-9 shrink-0 place-items-center rounded-full transition-colors hover:text-fg ${emojiOpen ? 'text-fg' : 'text-fg-subtle'}`}>
                    <Smile className="size-5" aria-hidden="true" />
                  </button>
                  <input
                    ref={input}
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    onPaste={onPaste}
                    maxLength={MAX_LENGTH}
                    placeholder={channel ? `Message ${channelOf(postTo).label}` : 'Message'}
                    aria-label={`Message to ${channelOf(postTo).label}`}
                    autoComplete="off"
                    className="h-full min-w-0 flex-1 bg-transparent px-2 text-base text-fg outline-none placeholder:text-fg-subtle sm:text-[14.5px]"
                  />
                  {text.length > 240 && <span className={`shrink-0 px-1 text-xs text-fg-subtle ${mono}`}>{text.length}/{MAX_LENGTH}</span>}
                  {user.isAdmin && (
                    <>
                      <input ref={fileInput} type="file" accept={IMAGE_TYPES.join(',')} onChange={pickFile} className="sr-only" tabIndex={-1} aria-hidden="true" />
                      <button type="button" onClick={() => fileInput.current?.click()} disabled={sending} aria-label="Attach an image" title="Attach an image" className="grid size-9 shrink-0 place-items-center rounded-full text-fg-subtle transition-colors hover:text-fg disabled:opacity-40">
                        <ImagePlus className="size-5" aria-hidden="true" />
                      </button>
                    </>
                  )}
                </div>
                <button type="submit" disabled={(!text.trim() && !file) || sending} aria-label="Send message" title="Send" className="group/send grid size-11 shrink-0 place-items-center rounded-full bg-cta text-cta-fg transition-[opacity,transform] hover:opacity-90 active:scale-95 disabled:cursor-not-allowed disabled:opacity-30">
                  <Send className="size-[18px] transition-transform group-hover/send:translate-x-0.5 group-hover/send:-translate-y-0.5" aria-hidden="true" />
                </button>
              </div>
            </>
          ) : (
            <p className="py-2 text-center text-[13px] text-fg-muted">
              {canWrite ? '📣 Only the VirVerse team posts announcements. Reply in Discussion.' : '👀 Demo sessions can read the chat. Create an account to join in!'}
            </p>
          )}
          {sendError && <p role="alert" className="mt-1.5 px-1 text-xs text-danger">{sendError}</p>}
        </form>
      </section>

      {/* Community info: a side panel on wide screens. */}
      {infoOpen && (
        <aside aria-label="Community" className="hidden w-80 shrink-0 flex-col border-l border-line bg-surface lg:flex xl:w-[22rem]">
          <div className="flex h-16 shrink-0 items-center gap-3 border-b border-line px-4">
            <button type="button" onClick={() => setInfoOpen(false)} aria-label="Close community info" className={iconButton}><X className="size-[18px]" aria-hidden="true" /></button>
            <h2 className="text-[15px] font-semibold tracking-tight text-fg">Community info</h2>
          </div>
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">{community}</div>
        </aside>
      )}

      {/* Phones and tablets: the same info as a bottom sheet. */}
      {infoOpen && createPortal(
        <div className="fixed inset-0 z-50 lg:hidden">
          <button type="button" className="absolute inset-0 cursor-default" style={{ background: 'var(--overlay)' }} onClick={() => setInfoOpen(false)} aria-label="Close community info" />
          <div role="dialog" aria-modal="true" aria-label="Community" className="animate-pop absolute inset-x-0 bottom-0 max-h-[85dvh] space-y-4 overflow-y-auto rounded-t-3xl border-t border-line bg-bg p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-pop">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold tracking-tight text-fg">Community</h2>
              <button type="button" onClick={() => setInfoOpen(false)} aria-label="Close" className="grid size-9 place-items-center rounded-full border border-line text-fg-muted"><X className="size-4" aria-hidden="true" /></button>
            </div>
            {community}
          </div>
        </div>,
        document.body,
      )}
    </div>
  )
}

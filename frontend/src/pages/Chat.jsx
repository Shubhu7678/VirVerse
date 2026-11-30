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
import { timeAgo } from '../utils/timeAgo'

const MAX_LENGTH = 300
const MAX_IMAGE_BYTES = 5 * 1024 * 1024
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
const mono = 'font-mono tabular-nums'
const card = 'rounded-2xl border border-line bg-surface'

const EMOJIS = ['👍', '🙌', '🎉', '🔥', '💡', '🤔', '😅', '❤️']
const REACTIONS = ['👍', '🔥', '😂', '🎉', '💡', '❤️']
// One tap sends these as a big sticker-style message.
const STICKERS = ['🔥', '🎉', '👏', '😂', '💯', '🚀']
const CELEBRATE = new Set(['🎉', '🚀'])

// Each channel has its own emoji and colour, so you can tell the rooms apart at a glance.
const CHANNELS = [
  { value: 'doubts', label: 'Doubts', emoji: '🤔', short: 'Doubts', hint: 'Stuck on a question? Ask here.' },
  { value: 'discussion', label: 'Discussion', emoji: '💬', short: 'Chat', hint: 'Ideas, concepts and general talk.' },
  { value: 'help', label: 'Help', emoji: '🆘', short: 'Help', hint: 'Help with the site or your account.' },
  { value: 'announcements', label: 'Announcements', emoji: '📣', short: 'News', hint: 'News from the VirVerse team.' },
]
const channelOf = (value) => CHANNELS.find((c) => c.value === value) ?? CHANNELS[1]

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

// A message made only of emoji is shown big, like a sticker.
const isSticker = (text) => {
  // Joiners and variation selectors are part of an emoji, so they are removed before checking what is left.
  const bare = text.replace(/\u{200D}|\u{FE0F}|\s/gu, '')
  return bare.length > 0 && /^\p{Extended_Pictographic}+$/u.test(bare) && [...bare].length <= 6
}

function Reactions({ message, canReact, onReact }) {
  const [picking, setPicking] = useState(false)
  const choose = (emoji) => { setPicking(false); onReact(message, emoji) }
  return (
    <div className="relative mt-1.5 flex flex-wrap items-center gap-1.5">
      {message.reactions.map((r) => (
        <button
          key={`${r.emoji}-${r.count}`}
          type="button"
          disabled={!canReact}
          onClick={() => onReact(message, r.emoji)}
          aria-pressed={r.mine}
          aria-label={`${r.emoji} ${r.count}`}
          className={`chat-bump inline-flex h-7 items-center gap-1 rounded-full border px-2.5 text-xs sm:h-6 sm:px-2 transition-colors ${r.mine ? 'border-fg bg-inset text-fg' : 'border-line bg-surface-2 text-fg-muted hover:border-line-strong'}`}
        >
          <span className="text-[13px] leading-none">{r.emoji}</span><span className={mono}>{r.count}</span>
        </button>
      ))}
      {canReact && (
        <>
          <button type="button" onClick={() => setPicking((open) => !open)} aria-expanded={picking} aria-label="Add a reaction" className={`grid size-8 place-items-center rounded-full border border-transparent text-fg-subtle sm:size-6 transition-colors hover:border-line hover:bg-surface-2 hover:text-fg ${message.reactions.length ? '' : 'sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100'}`}>
            <SmilePlus className="size-3.5" aria-hidden="true" />
          </button>
          {picking && (
            <div role="group" aria-label="Pick a reaction" className="chat-in absolute bottom-full left-0 z-10 mb-1 flex gap-0.5 rounded-full border border-line bg-surface p-1 shadow-lg">
              {REACTIONS.map((emoji) => (
                <button key={emoji} type="button" onClick={() => choose(emoji)} aria-label={`React with ${emoji}`} className="grid size-8 place-items-center rounded-full text-lg transition-transform hover:scale-125 hover:bg-inset">{emoji}</button>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}

function Message({ message, mine, admin, canReact, showChannel, onDelete, onMute, onReact, onImageLoad }) {
  const canDelete = mine || admin
  const sticker = isSticker(message.text) && !message.imageUrl
  const announcement = message.channel === 'announcements'
  const channel = channelOf(message.channel)

  const bubble = mine
    ? 'rounded-2xl rounded-tr-md bg-fg text-bg'
    : announcement
      ? 'rounded-2xl rounded-tl-md border border-line-strong bg-surface-2 text-fg'
      : 'rounded-2xl rounded-tl-md border border-line bg-surface-2 text-fg'

  return (
    <li className={`chat-in group flex gap-2.5 px-3 py-1.5 sm:gap-3 sm:px-5 sm:py-2 ${mine ? 'flex-row-reverse' : ''}`}>
      {message.role === 'admin' && !mine
        ? <Avatar name={message.name} src={message.avatarUrl} className="mt-1 size-8 text-xs ring-2 ring-surface sm:size-9" />
        : <Link to={mine ? '/profile' : `/u/${message.userId}`} className="mt-1 shrink-0 rounded-full" aria-label={`Open ${mine ? 'your' : message.name + "'s"} profile`}><Avatar name={message.name} src={message.avatarUrl} className="size-8 text-xs ring-2 ring-surface sm:size-9" /></Link>}
      <div className={`flex min-w-0 max-w-[88%] flex-col sm:max-w-[85%] ${mine ? 'items-end' : 'items-start'}`}>
        <p className={`flex flex-wrap items-center gap-x-2 gap-y-1 text-xs ${mine ? 'flex-row-reverse' : ''}`}>
          {mine || message.role === 'admin' ? <span className="text-[13px] font-semibold text-fg">{mine ? 'You' : message.name}</span> : <Link to={`/u/${message.userId}`} className="text-[13px] font-semibold text-fg hover:underline">{message.name}</Link>}
          <PlanBadge tier={message.tier} compact />
          {message.role === 'admin' && <span className="rounded-full border border-line-strong px-2 py-px text-[11px] font-medium text-fg">Admin</span>}
          <time dateTime={message.createdAt} className="text-fg-subtle">{timeAgo(message.createdAt)}</time>
          {showChannel && <span className="rounded-full bg-inset px-2 py-px text-[11px] text-fg-muted">{channel.emoji} {channel.label}</span>}
        </p>
        {message.text && (sticker
          ? <p className="mt-1 text-5xl leading-none" aria-label={message.text}>{message.text}</p>
          : <p className={`mt-1 break-words px-4 py-2.5 text-sm ${bubble}`}>{announcement && <span className="mr-1.5" aria-hidden="true">📣</span>}{message.text}</p>)}
        {message.imageUrl && (
          <a href={message.imageUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block">
            <img src={chatImageSrc(message.imageUrl)} onLoad={onImageLoad} loading="lazy" alt={`Image posted by ${message.name}`} className="max-h-72 max-w-full rounded-2xl border border-line" />
          </a>
        )}
        <Reactions message={message} canReact={canReact} onReact={onReact} />
      </div>
      {canDelete && (
        <div className="flex shrink-0 items-start gap-1 pt-1 sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
          {admin && !mine && (
            <button type="button" onClick={() => onMute(message)} aria-label={`Mute ${message.name} for an hour`} title="Mute for 1 hour" className="grid size-7 place-items-center rounded-full text-fg-subtle transition-colors hover:bg-inset hover:text-fg">
              <Ban className="size-3.5" aria-hidden="true" />
            </button>
          )}
          <button type="button" onClick={() => onDelete(message)} aria-label="Delete message" title="Delete message" className="grid size-7 place-items-center rounded-full text-fg-subtle transition-colors hover:bg-inset hover:text-danger">
            <Trash2 className="size-3.5" aria-hidden="true" />
          </button>
        </div>
      )}
    </li>
  )
}

function CommunityCard({ presence }) {
  const stats = [
    ['👥', 'Members', presence ? presence.members : '–'],
    ['🟢', 'Online', presence ? presence.online : '–'],
    ['💬', 'Channels', CHANNELS.length],
  ]
  return (
    <section aria-label="About the community" className={`overflow-hidden ${card}`}>
      <div className="border-b border-line bg-surface-2 p-5">
        <div className="flex items-center gap-3">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl border border-line bg-surface text-2xl">🎓</span>
          <div className="min-w-0">
            <h2 className="text-[15px] font-semibold text-fg">VirVerse Community</h2>
            <p className="mt-0.5 text-xs text-fg-muted">Learn, laugh and level up together.</p>
          </div>
        </div>
      </div>
      <dl className="grid grid-cols-3 gap-2 p-3">
        {stats.map(([emoji, label, value]) => (
          <div key={label} className="rounded-xl border border-line px-2 py-2.5 text-center">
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
  // Picked once per visit, so it stays steady while the page re-renders.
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
      <h2 className="flex items-center gap-2 px-5 pt-4 pb-2 text-sm font-semibold text-fg"><span aria-hidden="true">📌</span> Pinned</h2>
      <div className="divide-y divide-line border-t border-line">
        {GUIDES.map((guide) => (
          <details key={guide.title} className="group/guide">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-3 text-[13px] text-fg transition-colors hover:bg-surface-2 [&::-webkit-details-marker]:hidden">
              {guide.title}
              <ChevronDown className="size-3.5 text-fg-subtle transition-transform group-open/guide:rotate-180" aria-hidden="true" />
            </summary>
            <ul className="space-y-1.5 px-5 pb-4 text-xs text-fg-muted">
              {guide.lines.map((line) => <li key={line} className="flex gap-2"><span className="mt-1.5 size-1 shrink-0 rounded-full bg-line-strong" aria-hidden="true" />{line}</li>)}
            </ul>
          </details>
        ))}
      </div>
    </section>
  )
}

function ActiveMembers({ presence }) {
  return (
    <section aria-label="Active members" className={`overflow-hidden ${card}`}>
      <h2 className="flex items-center justify-between px-5 pt-4 pb-2 text-sm font-semibold text-fg">
        <span className="flex items-center gap-2"><span aria-hidden="true">🟢</span> Active now</span>
        <span className={`text-xs font-normal text-fg-subtle ${mono}`}>{presence ? presence.online : ''}</span>
      </h2>
      {!presence || presence.people.length === 0 ? (
        <p className="border-t border-line px-5 py-4 text-xs text-fg-subtle">{presence ? 'Nobody else is online right now. Be the one who starts the chat!' : 'Loading…'}</p>
      ) : (
        <ul className="divide-y divide-line border-t border-line">
          {presence.people.map((p) => (
            <li key={p.id} className="flex items-center gap-3 px-5 py-2.5">
              <span className="relative">
                <Avatar name={p.name} src={p.avatarUrl} className="size-8 text-[11px]" />
                <span className="absolute -right-0.5 -bottom-0.5 size-2.5 rounded-full border-2 border-surface bg-success" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1 truncate text-[13px] text-fg">{p.name}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export default function Chat() {
  const { user } = useAuth()
  const toast = useToast()
  const { messages, loading, error, refresh } = useChat()
  const presence = usePresence()
  const [channel, setChannel] = useState('')
  const [query, setQuery] = useState('')
  const [text, setText] = useState('')
  const [postTo, setPostTo] = useState('discussion')
  const [emojiOpen, setEmojiOpen] = useState(false)
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState('')
  const [file, setFile] = useState(null)
  const [preview, setPreview] = useState('')
  const [dragging, setDragging] = useState(false)
  const [party, setParty] = useState(0)
  // Phones: the search box and the community panel are tucked away until asked for.
  const [searchOpen, setSearchOpen] = useState(false)
  const [infoOpen, setInfoOpen] = useState(false)
  // Messages that arrived while you were reading further up.
  const [newCount, setNewCount] = useState(0)
  const seen = useRef(0)
  const fileInput = useRef(null)
  const scroller = useRef(null)
  const searchBox = useRef(null)
  const input = useRef(null)
  const stuckToBottom = useRef(true)
  const canWrite = !user.isDemo
  const postChannels = CHANNELS.filter((c) => c.value !== 'announcements' || user.isAdmin)

  const shown = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return messages.filter((m) => (!channel || (m.channel ?? 'discussion') === channel) && (!needle || m.text.toLowerCase().includes(needle) || m.name.toLowerCase().includes(needle)))
  }, [messages, channel, query])

  // Follow new messages only while the reader is already at the bottom, so reading older ones is not interrupted.
  useEffect(() => {
    const el = scroller.current
    if (el && stuckToBottom.current) {
      el.scrollTop = el.scrollHeight
      // Layout (fonts, images, the mobile tab row) can settle a frame later; settle to the bottom again.
      requestAnimationFrame(() => { if (stuckToBottom.current) el.scrollTop = el.scrollHeight })
    } else if (seen.current > 0 && shown.length > seen.current) setNewCount((n) => n + shown.length - seen.current)
    seen.current = shown.length
  }, [shown])

  // Escape closes the community sheet on phones.
  useEffect(() => {
    if (!infoOpen) return undefined
    const onKey = (e) => { if (e.key === 'Escape') setInfoOpen(false) }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [infoOpen])

  useEffect(() => {
    // "/" jumps to the chat search (Ctrl or Cmd + K is the page search in the sidebar).
    const onKey = (e) => {
      const typing = /^(input|textarea|select)$/i.test(e.target?.tagName ?? '') || e.target?.isContentEditable
      if (e.key === '/' && !typing && !e.metaKey && !e.ctrlKey) { e.preventDefault(); searchBox.current?.focus() }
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
    if (value && (value !== 'announcements' || user.isAdmin)) setPostTo(value)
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

  const activeChannel = CHANNELS.find((c) => c.value === channel)
  const firstName = user.name?.trim().split(/\s+/)[0] || 'friend'

  const community = (
    <>
      <CommunityCard presence={presence} />
      <TipCard />
      <Pinned />
      <ActiveMembers presence={presence} />
    </>
  )

  return (
    // On phones and tablets the chat fills the screen, like a messaging app: a slim top, messages, then the composer.
    <div className="mx-auto flex max-w-6xl flex-col gap-3 max-sm:h-[calc(100dvh-5.75rem)] sm:max-lg:h-[calc(100dvh-6.5rem)] sm:gap-4 lg:block lg:space-y-6">
      <header className="flex items-center gap-3 sm:gap-4">
        <span className="hidden size-14 shrink-0 place-items-center rounded-2xl border border-line bg-surface text-3xl sm:grid" aria-hidden="true">💬</span>
        <div className="min-w-0 flex-1">
          <h1 className="text-lg font-semibold tracking-tighter text-fg max-sm:sr-only sm:text-2xl">Community chat</h1>
          <p className="mt-0.5 hidden text-sm text-fg-muted sm:block">Hey {firstName} <span className="chat-wave" aria-hidden="true">👋</span> Ask doubts, show off wins and cheer each other on.</p>
          <p className="flex items-center gap-1.5 text-sm text-fg-muted sm:hidden">
            <span className="size-1.5 rounded-full bg-success" aria-hidden="true" />
            <span className={mono}>{presence?.online ?? 0}</span> online · {activeChannel ? activeChannel.label : 'All channels'}
          </p>
        </div>
        {presence && presence.online > 0 && (
          <p className="hidden items-center gap-2 rounded-full border border-line bg-surface px-3.5 py-1.5 text-[13px] text-fg-muted sm:inline-flex">
            <span className="relative flex size-2.5"><span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-60" /><span className="relative inline-flex size-2.5 rounded-full bg-success" /></span>
            <span className={`font-medium text-fg ${mono}`}>{presence.online}</span> learning right now
          </p>
        )}
        <button type="button" onClick={() => setSearchOpen((v) => !v)} aria-label="Search in chat" aria-pressed={searchOpen} className={`grid size-10 place-items-center rounded-full border transition-colors sm:hidden ${searchOpen ? 'border-fg bg-fg text-bg' : 'border-line text-fg-muted'}`}>
          <Search className="size-4" aria-hidden="true" />
        </button>
        <button type="button" onClick={() => setInfoOpen(true)} aria-label="Community info" className="grid size-10 place-items-center rounded-full border border-line text-fg-muted transition-colors hover:border-line-strong hover:text-fg lg:hidden">
          <Info className="size-4" aria-hidden="true" />
        </button>
      </header>

      <div className="grid gap-6 max-lg:flex max-lg:min-h-0 max-lg:flex-1 max-lg:flex-col max-lg:gap-0 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <div className="min-w-0 space-y-3 max-lg:flex max-lg:min-h-0 max-lg:flex-1 max-lg:flex-col max-lg:gap-3 max-lg:space-y-0">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div role="group" aria-label="Channel" className="grid grid-cols-5 gap-1.5 sm:flex sm:gap-2">
              {[{ value: '', label: 'All', short: 'All', emoji: null }, ...CHANNELS].map((c) => (
                <button key={c.value} type="button" aria-pressed={channel === c.value} onClick={() => pickChannel(c.value)} className={`flex flex-col items-center justify-center gap-0.5 rounded-2xl border py-1.5 text-[11px] font-medium transition-colors sm:h-9 sm:shrink-0 sm:flex-row sm:gap-1.5 sm:rounded-full sm:px-4 sm:py-0 sm:text-[13px] ${channel === c.value ? 'border-fg bg-fg text-bg' : 'border-line bg-surface text-fg-muted hover:border-line-strong hover:text-fg'}`}>
                  {c.emoji ? <span aria-hidden="true" className="text-base leading-none sm:text-sm">{c.emoji}</span> : <LayoutGrid className="size-4 sm:size-3.5" aria-hidden="true" />}
                  <span className="sm:hidden">{c.short}</span>
                  <span className="max-sm:hidden">{c.label}</span>
                </button>
              ))}
            </div>
            <div className={`relative sm:w-56 ${searchOpen ? '' : 'max-sm:hidden'}`}>
              <Search className="pointer-events-none absolute top-1/2 left-3.5 size-3.5 -translate-y-1/2 text-fg-subtle" aria-hidden="true" />
              <input ref={searchBox} type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search in chat" aria-label="Search in chat" className="h-10 w-full rounded-full border border-line bg-surface pr-12 pl-9 text-base text-fg outline-none sm:h-9 sm:text-[13px] transition-colors placeholder:text-fg-subtle hover:border-line-strong focus-visible:border-fg" />
              <kbd className="pointer-events-none absolute top-1/2 right-3 hidden -translate-y-1/2 rounded border border-line px-1 font-mono text-[10px] text-fg-subtle sm:block">/</kbd>
            </div>
          </div>

          <section
            aria-label="Chat"
            onDragOver={(e) => { if (user.isAdmin && e.dataTransfer?.types.includes('Files')) { e.preventDefault(); setDragging(true) } }}
            onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setDragging(false) }}
            onDrop={onDrop}
            className={`relative flex flex-col overflow-hidden rounded-2xl border bg-surface max-lg:min-h-0 max-lg:flex-1 ${dragging ? 'border-fg' : 'border-line'}`}
          >
            {dragging && <div className="pointer-events-none absolute inset-0 z-20 grid place-items-center bg-surface/90 text-sm font-medium text-fg">🖼️ Drop the image to attach it</div>}
            {party > 0 && <Confetti key={party} count={40} />}

            <div className="relative flex min-h-0 flex-1 flex-col lg:block">
            <div ref={scroller} onScroll={onScroll} role="log" aria-live="polite" aria-label="Messages" className="min-h-0 flex-1 overflow-y-auto overscroll-contain py-3 lg:h-[58vh] lg:min-h-80 lg:flex-none">
              {loading && <div className="skeleton m-4 h-24 rounded-2xl" role="status" aria-label="Loading messages" />}
              {!loading && error && messages.length === 0 && <div className="p-4"><ErrorBlock message={error} /></div>}
              {!loading && !(error && messages.length === 0) && shown.length === 0 && (
                <div className="grid h-full place-items-center px-6 text-center">
                  <div>
                    <p className="text-6xl" style={{ animation: 'vv-float 3s ease-in-out infinite' }} aria-hidden="true">{query ? '🔎' : activeChannel ? activeChannel.emoji : '🦊'}</p>
                    <p className="mt-4 text-base font-semibold text-fg">{query ? 'Nothing found' : 'It is quiet in here'}</p>
                    <p className="mt-1 text-sm text-fg-muted">{query ? 'Try a different word or clear the search.' : activeChannel ? `${activeChannel.hint} Be the first to write!` : 'Say hello and start the conversation!'}</p>
                  </div>
                </div>
              )}
              <ul>
                {shown.map((m) => (
                  <Message key={m.id} message={m} mine={String(m.userId) === String(user.id)} admin={user.isAdmin} canReact={canWrite} showChannel={!channel} onDelete={remove} onMute={mute} onReact={react} onImageLoad={keepAtBottom} />
                ))}
              </ul>
            </div>
            {newCount > 0 && (
              <button type="button" onClick={jumpToLatest} className="chat-in absolute bottom-3 left-1/2 z-10 inline-flex h-9 -translate-x-1/2 items-center gap-1.5 rounded-full bg-cta px-4 text-[13px] font-medium text-cta-fg shadow-pop">
                <ArrowDown className="size-3.5" aria-hidden="true" /> {newCount} new {newCount === 1 ? 'message' : 'messages'}
              </button>
            )}
            </div>

            <form onSubmit={submit} className="relative space-y-2.5 border-t border-line bg-surface-2 p-3">
              {canWrite ? (
                <>
                  <div className="flex items-center gap-1.5 overflow-x-auto max-sm:hidden" role="group" aria-label="Quick stickers">
                    <span className="shrink-0 pr-1 text-xs text-fg-subtle">Quick send</span>
                    {STICKERS.map((sticker) => (
                      <button key={sticker} type="button" disabled={sending} onClick={() => post(sticker)} aria-label={`Send ${sticker}`} className="grid size-9 shrink-0 place-items-center rounded-full border border-line bg-surface text-lg transition-transform hover:-translate-y-0.5 hover:scale-110 disabled:opacity-40">{sticker}</button>
                    ))}
                  </div>
                  {emojiOpen && (
                    <div role="group" aria-label="Emoji" className="chat-in absolute bottom-full left-3 z-10 mb-2 flex gap-0.5 rounded-full border border-line bg-surface p-1.5 shadow-lg max-sm:hidden">
                      {EMOJIS.map((emoji) => (
                        <button key={emoji} type="button" onClick={() => addEmoji(emoji)} aria-label={`Add ${emoji}`} className="grid size-8 place-items-center rounded-full text-lg transition-transform hover:scale-125 hover:bg-inset">{emoji}</button>
                      ))}
                    </div>
                  )}
                  {emojiOpen && (
                    <div className="chat-in space-y-2.5 rounded-2xl border border-line bg-surface p-3 sm:hidden">
                      <p className="text-xs text-fg-subtle">Quick send</p>
                      <div className="flex gap-2 overflow-x-auto" role="group" aria-label="Quick stickers">
                        {STICKERS.map((sticker) => (
                          <button key={sticker} type="button" disabled={sending} onClick={() => { post(sticker); setEmojiOpen(false) }} aria-label={`Send ${sticker}`} className="grid size-12 shrink-0 place-items-center rounded-full border border-line bg-surface-2 text-2xl active:scale-95 disabled:opacity-40">{sticker}</button>
                        ))}
                      </div>
                      <p className="text-xs text-fg-subtle">Add to your message</p>
                      <div className="flex gap-1 overflow-x-auto" role="group" aria-label="Emoji">
                        {EMOJIS.map((emoji) => (
                          <button key={emoji} type="button" onClick={() => addEmoji(emoji)} aria-label={`Add ${emoji}`} className="grid size-11 shrink-0 place-items-center rounded-full text-2xl active:bg-inset">{emoji}</button>
                        ))}
                      </div>
                    </div>
                  )}
                  {preview && (
                    <div className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-2">
                      <img src={preview} alt="Image to send" className="size-14 rounded-xl object-cover" />
                      <p className="min-w-0 flex-1 truncate text-xs text-fg-muted">{file.name}</p>
                      <button type="button" onClick={clearFile} aria-label="Remove image" className="grid size-7 place-items-center rounded-full text-fg-subtle transition-colors hover:bg-inset hover:text-fg"><X className="size-4" aria-hidden="true" /></button>
                    </div>
                  )}
                  <div className="flex items-center gap-2">
                    {user.isAdmin && (
                      <>
                        <input ref={fileInput} type="file" accept={IMAGE_TYPES.join(',')} onChange={pickFile} className="sr-only" tabIndex={-1} aria-hidden="true" />
                        <button type="button" onClick={() => fileInput.current?.click()} disabled={sending} aria-label="Attach an image" title="Attach an image" className="grid size-11 shrink-0 place-items-center rounded-full border border-line bg-surface text-fg-muted transition-colors hover:border-line-strong hover:text-fg disabled:opacity-40 sm:size-10">
                          <ImagePlus className="size-4" aria-hidden="true" />
                        </button>
                      </>
                    )}
                    <label className="relative shrink-0 sm:hidden">
                      <span className="inline-flex h-11 items-center gap-1 rounded-full border border-line bg-surface px-3 text-lg" aria-hidden="true">{channelOf(postTo).emoji}<ChevronDown className="size-3 text-fg-subtle" /></span>
                      <span className="sr-only">Post to channel</span>
                      <select value={postTo} onChange={(e) => setPostTo(e.target.value)} aria-label="Post to channel" className="absolute inset-0 size-full opacity-0">
                        {postChannels.map((c) => <option key={c.value} value={c.value}>{c.emoji} {c.label}</option>)}
                      </select>
                    </label>
                    <div className="relative hidden sm:block">
                      <select aria-label="Post to channel" value={postTo} onChange={(e) => setPostTo(e.target.value)} className="h-10 appearance-none rounded-full border border-line bg-surface pr-8 pl-4 text-[13px] text-fg outline-none transition-colors hover:border-line-strong focus-visible:border-fg">
                        {postChannels.map((c) => <option key={c.value} value={c.value}>{c.emoji} {c.label}</option>)}
                      </select>
                      <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-3.5 -translate-y-1/2 text-fg-subtle" aria-hidden="true" />
                    </div>
                    <div className="relative min-w-0 flex-1">
                      <input
                        ref={input}
                        value={text}
                        onChange={(e) => setText(e.target.value)}
                        onPaste={onPaste}
                        maxLength={MAX_LENGTH}
                        placeholder="Write a message"
                        aria-label="Message"
                        autoComplete="off"
                        className="h-11 w-full rounded-full border border-line bg-surface pr-11 pl-4 text-base text-fg outline-none transition-colors placeholder:text-fg-subtle hover:border-line-strong focus-visible:border-fg sm:h-10 sm:text-sm"
                      />
                      <button type="button" onClick={() => setEmojiOpen((open) => !open)} aria-expanded={emojiOpen} aria-label="Add emoji" className="absolute top-1/2 right-1.5 grid size-9 -translate-y-1/2 place-items-center rounded-full text-fg-subtle transition-colors hover:text-fg sm:right-2 sm:size-7">
                        <Smile className="size-4" aria-hidden="true" />
                      </button>
                    </div>
                    {text.length > 240 && <span className={`text-xs text-fg-subtle ${mono}`}>{text.length}/{MAX_LENGTH}</span>}
                    <button type="submit" disabled={(!text.trim() && !file) || sending} aria-label="Send message" className="group/send inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-cta px-4 text-[13px] font-medium text-cta-fg transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40 max-sm:w-11 max-sm:justify-center max-sm:px-0 sm:h-10">
                      <Send className="size-3.5 transition-transform group-hover/send:translate-x-0.5 group-hover/send:-translate-y-0.5" aria-hidden="true" /> <span className="max-sm:sr-only">Send</span>
                    </button>
                  </div>
                </>
              ) : (
                <p className="text-center text-[13px] text-fg-muted">👀 Demo sessions can read the chat. Create an account to join in!</p>
              )}
              {sendError && <p role="alert" className="text-xs text-danger">{sendError}</p>}
            </form>
          </section>

          <p className="text-xs text-fg-subtle max-lg:hidden">Recent messages stay while people are talking. After 30 quiet minutes only the last 20 remain.</p>
        </div>

        <aside aria-label="Community" className="space-y-4 max-lg:hidden">
          {community}
        </aside>
      </div>

      {infoOpen && createPortal(
        <div className="fixed inset-0 z-50 lg:hidden">
          <button type="button" className="absolute inset-0 cursor-default" style={{ background: 'var(--overlay)' }} onClick={() => setInfoOpen(false)} aria-label="Close community info" />
          <div role="dialog" aria-modal="true" aria-label="Community" className="animate-pop absolute inset-x-0 bottom-0 max-h-[85dvh] space-y-4 overflow-y-auto rounded-t-3xl border-t border-line bg-bg p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-pop">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold tracking-tight text-fg">Community</h2>
              <button type="button" onClick={() => setInfoOpen(false)} aria-label="Close" className="grid size-9 place-items-center rounded-full border border-line text-fg-muted"><X className="size-4" aria-hidden="true" /></button>
            </div>
            {community}
            <p className="text-xs text-fg-subtle">Recent messages stay while people are talking. After 30 quiet minutes only the last 20 remain.</p>
          </div>
        </div>,
        document.body,
      )}
    </div>
  )
}
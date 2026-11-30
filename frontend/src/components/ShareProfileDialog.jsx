import { useState } from 'react'
import { Check, Copy, ExternalLink, Share2 } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { setSharing } from '../api/share'
import { getErrorMessage } from '../api/client'
import Modal from './Modal'
import { useToast } from './ui/Toast'

const shareUrl = (slug) => `${window.location.origin}/s/${slug}`
const btn = 'inline-flex h-10 items-center justify-center gap-2 rounded-full border border-line-strong px-5 text-sm font-medium text-fg transition-colors hover:bg-surface-2 disabled:opacity-50'

/** Lets a student turn their shareable profile on, copy the link, or switch it off again. */
export default function ShareProfileDialog({ onClose }) {
  const { user, applyUser } = useAuth()
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)
  const slug = user?.shareSlug
  const url = slug ? shareUrl(slug) : ''

  const toggle = async (enabled) => {
    setBusy(true)
    try {
      const next = await setSharing(enabled)
      applyUser({ ...user, shareSlug: next })
      toast.success(enabled ? 'Your profile link is ready' : 'Sharing is off. The old link no longer works.')
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not change sharing'))
    } finally {
      setBusy(false)
    }
  }
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      toast.success('Link copied')
      setTimeout(() => setCopied(false), 1500)
    } catch { /* clipboard blocked: the link is still selectable */ }
  }
  const nativeShare = () => navigator.share?.({ title: `${user.name} on VirVerse`, text: `See what I have learned on VirVerse.`, url }).catch(() => {})

  return (
    <Modal title="Share your profile" onClose={onClose}>
      {slug ? (
        <div className="space-y-4">
          <p className="text-sm text-fg-muted">Anyone with this link can see your progress, skills and streak. They do not need an account.</p>
          <div className="flex items-center gap-2">
            <input readOnly value={url} onFocus={(e) => e.target.select()} aria-label="Your profile link" className="h-10 w-full min-w-0 rounded-full border border-line bg-surface px-4 font-mono text-xs text-fg outline-none focus:border-fg" />
            <button type="button" onClick={copy} className={btn}>
              {copied ? <Check className="size-4 text-success" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {typeof navigator !== 'undefined' && navigator.share && <button type="button" onClick={nativeShare} className={btn}><Share2 className="size-4" aria-hidden="true" /> Share…</button>}
            <a href={url} target="_blank" rel="noreferrer" className={btn}><ExternalLink className="size-4" aria-hidden="true" /> Preview</a>
          </div>
          <div className="border-t border-line pt-4">
            <p className="text-xs text-fg-subtle">It shows your name, photo, level, rank, how many topics and questions you finished in each language, and the days you were active. It never shows your email or your code.</p>
            <button type="button" disabled={busy} onClick={() => toggle(false)} className="mt-3 text-[13px] font-medium text-danger hover:underline disabled:opacity-50">Stop sharing</button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <p className="text-sm text-fg-muted">Make a link you can send to friends, teachers or a recruiter. It shows how many topics you finished in each language and how well you know them.</p>
          <ul className="space-y-1.5 text-sm text-fg-muted">
            <li>✅ Topics and questions solved, per language</li>
            <li>🧠 A skill level for each language</li>
            <li>🔥 Streak and active days</li>
            <li>🔒 Never your email, password or code</li>
          </ul>
          <button type="button" disabled={busy} onClick={() => toggle(true)} className={`${btn} border-fg bg-fg text-bg hover:bg-fg hover:opacity-90`}>{busy ? 'Creating…' : 'Create my link'}</button>
        </div>
      )}
    </Modal>
  )
}

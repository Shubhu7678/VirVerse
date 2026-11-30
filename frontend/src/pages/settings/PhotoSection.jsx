import { useRef, useState } from 'react'
import { Check, ImagePlus, Plus } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../components/ui/Toast'
import Avatar from '../../components/ui/Avatar'
import { AVATAR_MAX_MB, AVATAR_TYPES, selectAvatar, uploadAvatar } from '../../api/avatar'
import { getErrorMessage } from '../../api/client'
import { avatarImage } from '../../utils/avatarImage'

const panel = 'rounded-2xl border border-line bg-surface'
const MAX_UPLOADS = 3

export default function PhotoSection() {
  const { user, applyUser } = useAuth()
  const toast = useToast()
  const fileInput = useRef(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const name = user.name?.trim() || 'Learner'
  const photos = user.avatars ?? []
  const left = user.avatarUploadsLeft ?? 0
  const canUpload = !user.isDemo && left > 0 && !busy

  const run = async (action, success) => {
    setBusy(true)
    setError('')
    try {
      applyUser(await action())
      if (success) toast.success(success)
    } catch (err) {
      setError(err.response || err.request ? getErrorMessage(err) : err.message)
    } finally {
      setBusy(false)
    }
  }

  const onPick = (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (file) run(() => uploadAvatar(file), 'Profile photo updated')
  }

  return (
    <div className="max-w-2xl space-y-6">
      <section aria-label="Current photo" className={`flex flex-wrap items-center gap-5 p-5 ${panel}`}>
        <Avatar name={name} src={user.avatarUrl} className="size-24 text-3xl" />
        <div className="min-w-0 flex-1 basis-52">
          <p className="text-base font-semibold tracking-tight text-fg">{name}</p>
          <p className="mt-0.5 text-[13px] text-fg-muted">
            {user.avatarUrl ? 'This is the photo other students see.' : 'You are using your initials. Add a photo to stand out.'}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => fileInput.current?.click()}
              disabled={!canUpload}
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-cta px-4 text-[13px] font-medium text-cta-fg transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ImagePlus className="size-4" aria-hidden="true" /> {busy ? 'Working…' : 'Upload a photo'}
            </button>
            {user.avatarUrl && (
              <button
                type="button"
                onClick={() => run(() => selectAvatar(null))}
                disabled={busy}
                className="inline-flex h-9 items-center rounded-full border border-line bg-surface px-4 text-[13px] font-medium text-fg-muted transition-colors hover:border-line-strong hover:text-fg disabled:opacity-40"
              >
                Use my initials
              </button>
            )}
          </div>
          <input ref={fileInput} type="file" accept={AVATAR_TYPES.join(',')} onChange={onPick} className="sr-only" tabIndex={-1} aria-hidden="true" />
        </div>
      </section>

      {error && <p role="alert" className="rounded-xl border border-danger/40 bg-danger-soft px-3.5 py-2.5 text-[13px] text-danger">{error}</p>}

      <section aria-labelledby="photos-heading" className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 id="photos-heading" className="text-sm font-medium text-fg">Your photos</h3>
          <p className="font-mono text-xs tabular-nums text-fg-subtle">{photos.length} of {MAX_UPLOADS} uploads used</p>
        </div>
        <ul className="grid grid-cols-3 gap-3">
          {Array.from({ length: MAX_UPLOADS }, (_, index) => {
            const photo = photos[index]
            if (!photo) {
              return (
                <li key={`empty-${index}`}>
                  <button
                    type="button"
                    onClick={() => fileInput.current?.click()}
                    disabled={!canUpload}
                    aria-label="Add a photo"
                    className="grid aspect-square w-full place-items-center rounded-2xl border border-dashed border-line-strong text-fg-subtle transition-colors hover:border-fg hover:text-fg disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:border-line-strong disabled:hover:text-fg-subtle"
                  >
                    <span className="grid place-items-center gap-1 text-xs"><Plus className="size-5" aria-hidden="true" />Empty slot</span>
                  </button>
                </li>
              )
            }
            const current = user.avatarUrl === photo.url
            return (
              <li key={photo.id}>
                <button
                  type="button"
                  onClick={() => !current && run(() => selectAvatar(photo.id), 'Profile photo changed')}
                  disabled={busy}
                  aria-pressed={current}
                  aria-label={current ? 'Current photo' : 'Use this photo'}
                  className={`relative block aspect-square w-full overflow-hidden rounded-2xl border-2 transition-colors ${current ? 'border-fg' : 'border-line hover:border-line-strong'}`}
                >
                  <img src={avatarImage(photo.url, 320)} alt="" loading="lazy" className="size-full object-cover" />
                  {current && (
                    <span className="absolute right-2 bottom-2 inline-flex items-center gap-1 rounded-full bg-fg px-2 py-0.5 text-[11px] font-medium text-bg">
                      <Check className="size-3" strokeWidth={3} aria-hidden="true" /> Current
                    </span>
                  )}
                </button>
              </li>
            )
          })}
        </ul>
        <p className="text-xs leading-relaxed text-fg-subtle">
          Photos can be JPG, PNG or WebP, up to {AVATAR_MAX_MB} MB each. You can upload {MAX_UPLOADS} photos in total, ever, so choose
          carefully. You can switch between them at any time.
          {left === 0 && ' You have used all your uploads, but you can still switch between your photos.'}
          {user.isDemo && ' Demo accounts cannot add photos.'}
        </p>
      </section>
    </div>
  )
}

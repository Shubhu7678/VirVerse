import { useState } from 'react'
import { useAuth } from '../../context/AuthContext'
import { saveNotifications } from '../../api/preferences'
import { getErrorMessage } from '../../api/client'
import { useToast } from '../../components/ui/Toast'

export default function NotificationsSection() {
  const { user, applyUser } = useAuth()
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const on = user.streakReminders !== false
  const canEmail = !user.isDemo && !user.isAdmin

  const toggle = async () => {
    setBusy(true)
    try {
      applyUser(await saveNotifications(!on))
      toast.success(on ? 'Streak reminders are off' : 'Streak reminders are on')
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not save that'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="max-w-2xl space-y-4">
      <section aria-label="Email reminders" className="overflow-hidden rounded-2xl border border-line bg-surface">
        <div className="flex items-start justify-between gap-4 p-5">
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 text-base font-semibold text-fg"><span aria-hidden="true">🔥</span> Streak reminders</h2>
            <p className="mt-1 text-sm text-fg-muted">If you have a streak of 2 days or more and have not solved anything yet today, we send one short email in the evening so you do not lose it.</p>
            <p className="mt-2 text-xs text-fg-subtle">At most one email a day, sent to {user.email}. Every email has an unsubscribe link.</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={on && canEmail}
            aria-label="Streak reminder emails"
            disabled={busy || !canEmail}
            onClick={toggle}
            className={`relative h-7 w-12 shrink-0 rounded-full border transition-colors disabled:opacity-50 ${on && canEmail ? 'border-fg bg-fg' : 'border-line-strong bg-surface-2'}`}
          >
            <span className={`absolute top-0.5 left-0.5 size-5.5 rounded-full transition-transform ${on && canEmail ? 'translate-x-5 bg-bg' : 'bg-fg-subtle'}`} />
          </button>
        </div>
        {!canEmail && <p className="border-t border-line px-5 py-3 text-xs text-fg-subtle">Reminders are only sent to student accounts.</p>}
      </section>
    </div>
  )
}

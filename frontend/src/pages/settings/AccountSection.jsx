import { Link } from 'react-router-dom'
import { LogOut } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import Avatar from '../../components/ui/Avatar'

const panel = 'rounded-2xl border border-line bg-surface'

function Row({ label, children }) {
  return (
    <div className="flex items-center justify-between gap-4 px-5 py-3.5">
      <dt className="text-[13px] text-fg-subtle">{label}</dt>
      <dd className="min-w-0 truncate text-[13px] font-medium text-fg">{children}</dd>
    </div>
  )
}

export default function AccountSection() {
  const { user, logout } = useAuth()
  const name = user.name?.trim() || 'Learner'
  const role = user.isAdmin ? 'Admin' : user.isDemo ? 'Demo' : 'Student'
  const joined = user.createdAt ? new Date(user.createdAt).toLocaleDateString(undefined, { dateStyle: 'long' }) : null

  return (
    <div className="max-w-2xl space-y-6">
      <section aria-label="Your account" className={`overflow-hidden ${panel}`}>
        <div className="flex items-center gap-4 p-5">
          <Avatar name={name} src={user.avatarUrl} className="size-14 text-lg" />
          <div className="min-w-0">
            <p className="truncate text-base font-semibold tracking-tight text-fg">{name}</p>
            <p className="truncate text-sm text-fg-muted">{user.email}</p>
          </div>
        </div>
        <dl className="divide-y divide-line border-t border-line">
          <Row label="Role">{role}</Row>
          <Row label="Level">{user.level ?? 1}</Row>
          <Row label="Points">{user.points ?? 0}</Row>
          {joined && <Row label="Joined">{joined}</Row>}
        </dl>
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <Link to="/profile" className="inline-flex h-9 items-center rounded-full border border-line bg-surface px-4 text-[13px] font-medium text-fg transition-colors hover:border-line-strong hover:bg-surface-2">
          View your profile
        </Link>
        <button
          type="button"
          onClick={logout}
          className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-surface px-4 text-[13px] font-medium text-fg-muted transition-colors hover:border-danger/50 hover:bg-danger-soft hover:text-danger"
        >
          <LogOut className="size-3.5" aria-hidden="true" /> Sign out
        </button>
      </div>
    </div>
  )
}

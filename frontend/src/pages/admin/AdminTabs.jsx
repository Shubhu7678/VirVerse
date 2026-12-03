import { Link } from 'react-router-dom'

const TABS = [
  { id: 'students', label: 'Students', to: '/admin', tour: 'admin-students' },
  { id: 'analytics', label: 'Analytics', to: '/admin/analytics' },
  { id: 'runner', label: 'Code runner', to: '/admin/runner' },
  { id: 'logs', label: 'Activity log', to: '/admin/logs', tour: 'admin-logs' },
  { id: 'emails', label: 'Emails', to: '/admin/emails', tour: 'admin-emails' },
  { id: 'contest', label: 'Daily contest', to: '/admin/contest' },
]

/** The admin pages share one sidebar item; this switches between them. */
export default function AdminTabs({ active }) {
  return (
    <nav aria-label="Admin" className="-mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      {TABS.map((tab) => (
        <Link
          key={tab.id}
          to={tab.to}
          data-tour={tab.tour}
          aria-current={active === tab.id ? 'page' : undefined}
          className={`inline-flex h-9 shrink-0 items-center rounded-full border px-4 text-[13px] transition-colors ${
            active === tab.id ? 'border-fg bg-fg font-medium text-bg' : 'border-line bg-surface text-fg-muted hover:border-line-strong hover:text-fg'
          }`}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  )
}

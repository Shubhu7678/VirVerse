import { Link } from 'react-router-dom'

const TABS = [
  { id: 'submissions', label: 'Submissions', to: '/submissions' },
  { id: 'completed', label: 'Completed', to: '/completed' },
]

/** Switches between the two views of your progress, which share one item in the sidebar. */
export default function ProgressTabs({ active }) {
  return (
    <nav aria-label="Your progress" className="flex gap-2">
      {TABS.map((tab) => (
        <Link
          key={tab.id}
          to={tab.to}
          aria-current={active === tab.id ? 'page' : undefined}
          className={`inline-flex h-9 items-center rounded-full border px-4 text-[13px] transition-colors ${
            active === tab.id ? 'border-fg bg-fg font-medium text-bg' : 'border-line bg-surface text-fg-muted hover:border-line-strong hover:text-fg'
          }`}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  )
}

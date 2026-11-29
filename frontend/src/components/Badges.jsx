// Outlined pill with a status dot: green, amber and red carry meaning, grey is neutral.
const difficultyDot = { Easy: 'bg-success', Medium: 'bg-warn', Hard: 'bg-danger' }

const statusStyles = {
  completed: ['Completed', 'bg-success'],
  attempted: ['Attempted', 'bg-warn'],
  todo: ['To do', 'bg-line-strong'],
}

const base = 'inline-flex items-center gap-1.5 rounded-full border border-line px-2 py-px text-xs font-medium text-fg-muted'

export function DifficultyBadge({ level }) {
  return (
    <span className={base}>
      <span className={`size-1.5 rounded-full ${difficultyDot[level] || 'bg-line-strong'}`} aria-hidden="true" />
      {level}
    </span>
  )
}

export function StatusBadge({ status }) {
  const [label, dot] = statusStyles[status] || statusStyles.todo
  return (
    <span className={base}>
      <span className={`size-1.5 rounded-full ${dot}`} aria-hidden="true" />
      {label}
    </span>
  )
}

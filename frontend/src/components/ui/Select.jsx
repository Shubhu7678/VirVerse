import { ChevronDown } from 'lucide-react'

/** Styled native select (keeps platform keyboard and mobile behaviour). Pass <option>s as children. */
export default function Select({ label, className = '', children, ...props }) {
  return (
    <div className={`relative ${className}`}>
      <select
        aria-label={label}
        className="h-9 w-full appearance-none rounded-full border border-line bg-surface pr-9 pl-4 text-[13px] text-fg outline-none transition-colors hover:border-line-strong focus-visible:border-fg"
        {...props}
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute top-1/2 right-3.5 size-3.5 -translate-y-1/2 text-fg-subtle" aria-hidden="true" />
    </div>
  )
}

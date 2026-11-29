const initialsOf = (name) => (name || '?').trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()

/** Gradient circle with initials; the colour is derived from the name so it is stable per person. */
export default function Avatar({ name, className = 'size-8 text-xs' }) {
  let hash = 0
  for (const ch of name || '?') hash = (hash * 31 + ch.charCodeAt(0)) % 360
  return (
    <span
      aria-hidden="true"
      style={{ backgroundImage: `linear-gradient(135deg, hsl(${hash} 70% 55%), hsl(${(hash + 60) % 360} 70% 40%))` }}
      className={`grid shrink-0 place-items-center rounded-full font-semibold text-white ${className}`}
    >
      {initialsOf(name)}
    </span>
  )
}

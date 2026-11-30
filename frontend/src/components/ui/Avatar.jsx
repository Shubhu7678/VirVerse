import { avatarImage } from '../../utils/avatarImage'

const initialsOf = (name) => (name || '?').trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()

/** A person's photo (`src`) or, without one, a gradient circle with initials. The colour comes from the name so it is stable. */
export default function Avatar({ name, src = null, className = 'size-8 text-xs' }) {
  if (src) {
    return <img src={avatarImage(src)} alt="" loading="lazy" className={`shrink-0 rounded-full bg-inset object-cover ${className}`} />
  }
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

/** Circular progress: a thin track with a filled arc. `children` is drawn in the centre (usually the percent). */
export default function ProgressRing({ percent, size = 40, stroke = 3, label, children, className = '' }) {
  const value = Math.min(Math.max(percent, 0), 100)
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={value}
      aria-label={label}
      className={`relative inline-grid shrink-0 place-items-center ${className}`}
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" strokeWidth={stroke} className="stroke-line-strong/60" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - value / 100)}
          className={`transition-[stroke-dashoffset] duration-700 ${value >= 100 ? 'stroke-success' : 'stroke-fg'}`}
        />
      </svg>
      {children != null && <span className="absolute inset-0 grid place-items-center font-mono text-[10px] font-medium tabular-nums text-fg">{children}</span>}
    </div>
  )
}

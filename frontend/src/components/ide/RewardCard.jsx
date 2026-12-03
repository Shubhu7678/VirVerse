import { useEffect, useState } from 'react'
import { ArrowRight, Check, CircleCheck, Users } from 'lucide-react'
import { fetchSubmissionActivity } from '../../api/execute'
import useAsync from '../../hooks/useAsync'
import { getStreak } from '../../utils/streak'

/** Counts up from 0 to `target`, so a reward feels earned. */
function useCountUp(target, ms = 900) {
  const [value, setValue] = useState(0)
  useEffect(() => {
    if (!target) return undefined
    const start = performance.now()
    let frame
    const tick = (now) => {
      const t = Math.min((now - start) / ms, 1)
      setValue(Math.round(target * (1 - (1 - t) ** 3)))
      if (t < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [target, ms])
  return value
}

function LevelBar({ reward }) {
  const after = reward.totalPoints % 100
  const before = Math.max(reward.totalPoints - reward.points, 0) % 100
  const [width, setWidth] = useState(before)
  const [level, setLevel] = useState(reward.levelUp ? reward.level - 1 : reward.level)

  useEffect(() => {
    const timers = [setTimeout(() => setWidth(reward.levelUp ? 100 : after), 200)]
    if (reward.levelUp) {
      // Fill to the top, then start the new level.
      timers.push(setTimeout(() => { setLevel(reward.level); setWidth(0) }, 1100))
      timers.push(setTimeout(() => setWidth(after), 1250))
    }
    return () => timers.forEach(clearTimeout)
  }, [after, reward.levelUp, reward.level])

  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between gap-3 text-xs text-fg-muted">
        <span>
          <span className="font-medium text-fg">Level {level}</span>
          {reward.levelUp && level === reward.level && <span className="ml-2 font-medium text-success">Level up!</span>}
        </span>
        <span className="tabular-nums">{100 - after} pts to level {reward.level + 1}</span>
      </div>
      <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={width} aria-label="Progress to the next level" className="h-1.5 overflow-hidden rounded-full bg-inset">
        <div className="h-full rounded-full bg-success transition-[width] duration-[900ms] ease-out" style={{ width: `${width}%` }} />
      </div>
    </div>
  )
}

function Pill({ emoji, children }) {
  return (
    <li className="anim-pop inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-1 text-xs font-medium text-fg">
      <span aria-hidden="true">{emoji}</span>{children}
    </li>
  )
}

/**
 * Shown in the Test Results tab when an answer is accepted: one headline, the points counting up, the level bar
 * filling, and the streak and badges in one row. `badges` is [{ emoji, text }].
 */
/** "See how others solved it": opens the Solutions tab, now that it is unlocked. */
function OthersLink({ onClick, others }) {
  if (!onClick) return null
  return (
    <button type="button" onClick={onClick} className="group inline-flex items-center gap-1.5 text-[12.5px] font-medium text-fg hover:underline">
      <Users className="size-3.5" aria-hidden="true" />
      {others > 0 ? `See how ${others} ${others === 1 ? 'other learner' : 'others'} solved it` : 'Solutions are unlocked'}
      <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
    </button>
  )
}

export default function RewardCard({ submission, badges = [], onSolutions, others = 0 }) {
  const reward = submission.reward
  const points = useCountUp(reward?.points ?? 0)
  const activity = useAsync(fetchSubmissionActivity, `reward-activity-${submission.id}`)
  const streak = activity.data ? getStreak(activity.data.asOf, activity.data.activity) : null
  const tests = `All ${submission.totalCount} test ${submission.totalCount === 1 ? 'case' : 'cases'} passed`

  if (!reward) {
    // Solved before: no new points, just a pat on the back.
    return (
      <section aria-label="Solved" className="anim-pop flex items-center gap-3 rounded-2xl border border-success/30 bg-success-soft px-4 py-3">
        <CircleCheck className="size-5 shrink-0 text-success" aria-hidden="true" />
        <div>
          <p className="text-sm font-semibold text-fg">Solved again</p>
          <p className="text-xs text-fg-muted">{tests}. You already earned the points for this one.</p>
          <div className="mt-1.5"><OthersLink onClick={onSolutions} others={others} /></div>
        </div>
      </section>
    )
  }

  const pills = [
    ...(streak?.current > 0 ? [{ emoji: '🔥', text: streak.current === 1 ? 'Streak started' : `${streak.current}-day streak` }] : []),
    ...badges,
  ]

  return (
    <section aria-label="Your reward" className="anim-pop overflow-hidden rounded-2xl border border-success/30 bg-success-soft">
      <div className="flex items-center justify-between gap-4 p-4">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-success text-white">
            <Check className="size-5" strokeWidth={3} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-base font-semibold text-fg">Solved!</p>
            <p className="text-xs text-fg-muted">{tests}</p>
          </div>
        </div>
        <p className="shrink-0 text-right" aria-label={`${reward.points} points earned`}>
          <span className="font-mono text-3xl font-semibold tracking-tight text-success tabular-nums">+{points}</span>
          <span className="block text-xs text-fg-muted">points</span>
        </p>
      </div>
      <div className="space-y-3 border-t border-success/20 bg-surface/40 p-4">
        <LevelBar reward={reward} />
        {pills.length > 0 && (
          <ul className="flex flex-wrap gap-2" aria-label="What you earned">
            {pills.map((p) => <Pill key={p.text} emoji={p.emoji}>{p.text}</Pill>)}
          </ul>
        )}
        <OthersLink onClick={onSolutions} others={others} />
      </div>
    </section>
  )
}

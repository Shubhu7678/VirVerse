import { useEffect, useState } from 'react'
import { CircleCheck } from 'lucide-react'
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
      <div className="mb-1.5 flex items-center justify-between text-xs text-fg-muted">
        <span>Level <span className="font-mono tabular-nums text-fg">{level}</span>{reward.levelUp && level === reward.level && <span className="ml-2 font-medium text-fg">Level up! 🎉</span>}</span>
        <span className="font-mono tabular-nums">{reward.totalPoints % 100} / 100 pts</span>
      </div>
      <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={width} aria-label="Progress to the next level" className="h-2.5 overflow-hidden rounded-full bg-inset">
        <div className="h-full rounded-full bg-fg transition-[width] duration-[900ms] ease-out" style={{ width: `${width}%` }} />
      </div>
    </div>
  )
}

/**
 * Shown in the Test Results tab when an answer is accepted: points counting up, the level bar filling, the streak,
 * and a badge or two for what the student just did. `badges` is [{ emoji, text }].
 */
export default function RewardCard({ submission, badges = [] }) {
  const reward = submission.reward
  const points = useCountUp(reward?.points ?? 0)
  const activity = useAsync(fetchSubmissionActivity, `reward-activity-${submission.id}`)
  const streak = activity.data ? getStreak(activity.data.asOf, activity.data.activity) : null

  if (!reward) {
    // Solved before: no new points, just a pat on the back.
    return (
      <p className="anim-pop flex items-center gap-2 rounded-control bg-success-soft px-3 py-2 text-sm text-success"><CircleCheck className="size-4 shrink-0" aria-hidden="true" /> All test cases passed. You already solved this one, nice work.</p>
    )
  }

  return (
    <section aria-label="Your reward" className="anim-pop space-y-4 rounded-2xl border border-success/40 bg-success-soft p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="flex items-center gap-2 text-sm font-medium text-success"><CircleCheck className="size-4 shrink-0" aria-hidden="true" /> All test cases passed. Question solved!</p>
          <p className="mt-1 font-mono text-4xl font-semibold tracking-tight text-fg tabular-nums" aria-label={`${reward.points} points earned`}>+{points}<span className="ml-1.5 font-sans text-sm font-normal tracking-normal text-fg-muted">points</span></p>
        </div>
        {streak?.current > 0 && (
          <p className="rounded-full border border-line bg-surface px-3.5 py-1.5 text-sm font-medium text-fg">
            <span aria-hidden="true">🔥</span> {streak.current === 1 ? 'Streak started!' : `Day ${streak.current} streak`}
          </p>
        )}
      </div>
      <LevelBar reward={reward} />
      {badges.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Badges you earned">
          {badges.map((b) => (
            <li key={b.text} className="anim-pop inline-flex items-center gap-1.5 rounded-full border border-line-strong bg-surface px-3 py-1.5 text-[13px] font-medium text-fg"><span aria-hidden="true">{b.emoji}</span>{b.text}</li>
          ))}
        </ul>
      )}
    </section>
  )
}

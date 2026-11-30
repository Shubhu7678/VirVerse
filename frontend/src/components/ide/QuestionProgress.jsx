import { Link } from 'react-router-dom'
import { fetchTopicTasks } from '../../api/tasks'
import { fetchSubmissionActivity } from '../../api/execute'
import useAsync from '../../hooks/useAsync'
import ProgressRing from '../ui/ProgressRing'
import { getStreak, readGoal } from '../../utils/streak'
import { taskPath } from '../../utils/languageRoutes'

const DOT = { completed: 'bg-fg', attempted: 'border border-fg bg-transparent', todo: 'bg-line-strong' }

/**
 * The header's progress: one dot per question in this topic (filled once done) and today's goal as a ring.
 * `refresh` changes after every submission, so both update as soon as a question is solved.
 */
export default function QuestionProgress({ task, status, refresh }) {
  const topic = useAsync(() => fetchTopicTasks(task.language, task.category), `topic-${task.language}-${task.category}-${refresh}`)
  const activity = useAsync(fetchSubmissionActivity, `ide-activity-${refresh}`)

  // The question being solved right now is always up to date, even before the topic list is fetched again.
  const tasks = (topic.data?.tasks ?? []).map((t) => (t.slug === task.slug ? { ...t, status } : t))
  const done = tasks.filter((t) => t.status === 'completed').length
  const goal = readGoal()
  const today = activity.data ? getStreak(activity.data.asOf, activity.data.activity).doneToday : 0
  const goalMet = today >= goal

  return (
    <div className="flex w-full items-center gap-4 sm:w-auto">
      <div className="min-w-0 flex-1 sm:flex-none">
        <div className="mb-1.5 flex items-baseline justify-between gap-3 text-xs text-fg-muted">
          <span>Question <span className="font-mono tabular-nums text-fg">{String(task.questionOrder || 1).padStart(2, '0')}</span>{tasks.length > 0 && <> · <span className="font-mono tabular-nums">{done}/{tasks.length}</span> done</>}</span>
          <span className="sm:hidden">{status === 'completed' ? 'Completed ✓' : status === 'attempted' ? 'In progress' : 'Ready to solve'}</span>
        </div>
        {tasks.length > 0 ? (
          <ol aria-label={`${done} of ${tasks.length} questions finished in this topic`} className="flex flex-wrap items-center gap-1">
            {tasks.map((t) => {
              const current = t.slug === task.slug
              return (
                <li key={t.slug}>
                  <Link
                    to={taskPath(task.language, t.slug)}
                    title={`${t.title}${t.status === 'completed' ? ' (done)' : ''}`}
                    aria-label={`${t.title}${t.status === 'completed' ? ', done' : ''}${current ? ', you are here' : ''}`}
                    aria-current={current ? 'step' : undefined}
                    className={`block rounded-full transition-all ${current ? 'size-3 ring-2 ring-fg ring-offset-2 ring-offset-surface' : 'size-2.5 hover:scale-125'} ${DOT[t.status] ?? DOT.todo}`}
                  />
                </li>
              )
            })}
          </ol>
        ) : (
          <div className="h-2.5 w-full rounded-full bg-inset sm:w-44" />
        )}
      </div>
      <div className="flex shrink-0 items-center gap-2" title={`Your daily goal is ${goal} ${goal === 1 ? 'question' : 'questions'} a day. Change it on the Dashboard.`}>
        <ProgressRing percent={Math.min((today / goal) * 100, 100)} size={36} stroke={3.5} label="Today's goal">
          {goalMet ? '✓' : `${Math.min(today, goal)}/${goal}`}
        </ProgressRing>
        <span className="hidden text-xs leading-tight text-fg-muted lg:block">Today&apos;s<br />goal</span>
      </div>
    </div>
  )
}

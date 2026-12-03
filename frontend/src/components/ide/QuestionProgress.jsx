import { Link } from 'react-router-dom'
import { Check, Target } from 'lucide-react'
import { fetchTopicTasks } from '../../api/tasks'
import { fetchSubmissionActivity } from '../../api/execute'
import useAsync from '../../hooks/useAsync'
import { getStreak, readGoal } from '../../utils/streak'
import { taskPath } from '../../utils/languageRoutes'

const SEGMENT = { completed: 'bg-fg', attempted: 'bg-fg-subtle', todo: 'bg-line-strong' }

/**
 * The header's progress: a segmented bar with one segment per question in this topic (filled once done, the
 * current one marked), and today's goal as a small pill. `refresh` changes after every submission, so both
 * update as soon as a question is solved.
 */
export default function QuestionProgress({ task, status, refresh }) {
  const topic = useAsync(() => fetchTopicTasks(task.language, task.category), `topic-${task.language}-${task.category}-${refresh}`)
  const activity = useAsync(fetchSubmissionActivity, `ide-activity-${refresh}`)

  // The question being solved right now is always up to date, even before the topic list is fetched again.
  const tasks = (topic.data?.tasks ?? []).map((t) => (t.slug === task.slug ? { ...t, status } : t))
  const done = tasks.filter((t) => t.status === 'completed').length
  const position = tasks.findIndex((t) => t.slug === task.slug) + 1 || task.questionOrder || 1
  const goal = readGoal()
  const today = activity.data ? getStreak(activity.data.asOf, activity.data.activity).doneToday : 0
  const goalMet = today >= goal

  return (
    <div className="flex w-full items-center gap-3 sm:w-auto sm:gap-5">
      <div className="min-w-0 flex-1 sm:w-64 sm:flex-none">
        <p className="mb-1 flex items-baseline justify-between gap-3 text-xs text-fg-muted">
          <span>
            Question <span className="font-medium tabular-nums text-fg">{position}</span>
            {tasks.length > 0 && <> of <span className="tabular-nums">{tasks.length}</span></>}
          </span>
          {tasks.length > 0 && <span className="tabular-nums">{done} done</span>}
        </p>
        {tasks.length > 0 ? (
          <ol aria-label={`${done} of ${tasks.length} questions finished in this topic`} className="flex items-center gap-[3px]">
            {tasks.map((t, i) => {
              const current = t.slug === task.slug
              return (
                <li key={t.slug} className="min-w-0 flex-1">
                  <Link
                    to={taskPath(task.language, t.slug)}
                    title={`${i + 1}. ${t.title}${t.status === 'completed' ? ' (done)' : ''}`}
                    aria-label={`Question ${i + 1}: ${t.title}${t.status === 'completed' ? ', done' : ''}${current ? ', you are here' : ''}`}
                    aria-current={current ? 'step' : undefined}
                    className="group block py-1.5"
                  >
                    <span
                      className={`block rounded-full transition-all group-hover:opacity-70 ${current ? 'h-1.5 bg-accent' : `h-1 ${SEGMENT[t.status] ?? SEGMENT.todo}`}`}
                    />
                  </Link>
                </li>
              )
            })}
          </ol>
        ) : (
          <div className="my-1.5 h-1 w-full rounded-full bg-line-strong" />
        )}
      </div>
      <div
        className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium tabular-nums ${goalMet ? 'border-success/40 bg-success-soft text-success' : 'border-line bg-surface-2 text-fg-muted'}`}
        title={`Your daily goal is ${goal} ${goal === 1 ? 'question' : 'questions'} a day. Change it on the Dashboard.`}
        aria-label={`Today's goal: ${Math.min(today, goal)} of ${goal} done`}
      >
        {goalMet ? <Check className="size-3.5" aria-hidden="true" /> : <Target className="size-3.5" aria-hidden="true" />}
        <span><span className={goalMet ? '' : 'text-fg'}>{Math.min(today, goal)}</span>/{goal}<span className="max-sm:hidden"> today</span></span>
      </div>
    </div>
  )
}

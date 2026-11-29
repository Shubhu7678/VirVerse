import { useCallback, useState } from 'react'
import { Link } from 'react-router-dom'
import { fetchTaskPage } from '../api/tasks'
import useAsync from '../hooks/useAsync'
import { LoadingBlock, ErrorBlock, EmptyState } from '../components/States'
import QuestionList from '../components/QuestionList'

const views = {
  all: { title: 'Practice problems' },
  completed: { title: 'Completed tasks', subtitle: 'Questions you have solved.' },
}

const PAGE_SIZE = 12
const FIRST_QUERY = { page: 1, search: '', difficulty: '', status: '', topic: '', sort: 'order' }

// Remounts when the language or view changes so filters from one list never leak into another.
export default function Tasks({ view = 'all', language = 'c' }) {
  return <TaskPages key={`${language}-${view}`} view={view} language={language} />
}

function TaskPages({ view, language }) {
  const title = language === 'javascript' ? 'JavaScript' : language === 'python' ? 'Python' : 'C'
  const topicsPath = language === 'c' ? '/tasks' : `/${language}`
  const [query, setQuery] = useState(FIRST_QUERY)
  // The Completed view is the same list with the status pinned on the server.
  const params = { ...query, limit: PAGE_SIZE, ...(view === 'completed' && { status: 'completed' }) }
  const { data, loading, error } = useAsync(() => fetchTaskPage(language, params), `tasks-${language}-${JSON.stringify(params)}`)
  // Keep showing the previous page while the next one loads, so the list does not flash empty.
  const [shown, setShown] = useState(null)
  if (data && data !== shown) setShown(data)
  const onQuery = useCallback((next) => setQuery(next), [])

  if (!shown && loading) return <LoadingBlock label="Loading questions…" />
  if (!shown && error) return <ErrorBlock message={error} />
  if (!shown) return null

  const topicNames = Object.fromEntries(shown.categories.map((c) => [c.slug, c.name]))
  const isPractice = view === 'all'
  const { completed, total: overall, percent } = shown.stats
  const subtitle = isPractice
    ? `Every ${title} question in one place, ordered by the learning roadmap.`
    : views[view].subtitle

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <section>
        <h2 className="text-2xl font-semibold tracking-tighter text-fg">{views[view].title}</h2>
        <p className="mt-1 text-sm text-fg-muted">{subtitle}</p>
        {isPractice && (
          <div className="mt-5 max-w-md">
            <div className="mb-2 flex items-baseline justify-between font-mono text-xs tabular-nums">
              <span className="text-fg-subtle">{completed} of {overall} completed</span>
              <span className="font-medium text-fg">{percent}%</span>
            </div>
            <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-label="Practice problems completed" className="h-1 w-full overflow-hidden rounded-full bg-inset">
              <div className="h-full rounded-full bg-fg" style={{ width: `${percent}%` }} />
            </div>
          </div>
        )}
      </section>
      <QuestionList
        tasks={shown.tasks}
        topicNames={topicNames}
        pageSize={PAGE_SIZE}
        remote={{ total: shown.total, overall, completed, loading, onQuery }}
        showTopic
        fixedStatus={view === 'all' ? null : view}
        language={language}
        emptyState={
          <EmptyState
            title={view === 'completed' ? 'Nothing completed yet' : 'No questions here'}
            text={view === 'completed' ? 'Solve a question and it will appear here.' : 'There are no questions to show.'}
          >
            <Link to={topicsPath} className="text-[13px] font-medium text-fg underline-offset-2 hover:underline">
              Browse topics
            </Link>
          </EmptyState>
        }
      />
    </div>
  )
}

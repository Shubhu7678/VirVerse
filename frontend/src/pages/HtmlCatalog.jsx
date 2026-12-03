import { useEffect, useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import {
  Accessibility, ArrowRight, Braces, Briefcase, CalendarDays, Captions, Check, ChefHat, ChevronsUpDown, Clapperboard,
  Clock, Code, FileCode, Heading1, Image as ImageIcon, LayoutTemplate, Link as LinkIcon, List, ListChecks, Navigation,
  PanelsTopLeft, Pilcrow, Quote, Table, Tag, TextCursorInput, Type, UserRound,
} from 'lucide-react'
import { ErrorBlock } from '../components/States'
import { fetchHtmlProgress } from '../api/webDevelopment'
import { getErrorMessage } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { clearAsyncCache } from '../hooks/useAsync'
import { HTML_LEVELS, HTML_LESSONS, HTML_PROJECTS, HTML_PROJECTS_BY_LEVEL, HTML_TASKS } from '../data/htmlBasics'

const COURSE_PATH = '/web-development/html'
const TOPICS_PATH = '/web-development/html-basics'
const TASKS_BY_ID = new Map(HTML_TASKS.map((task) => [task.id, task]))

// One icon per lesson, so the list can be scanned by what each lesson is about.
const TASK_ICONS = {
  'html-01-first-page': Code,
  'html-02-headings': Heading1,
  'html-03-paragraphs-breaks': Pilcrow,
  'html-04-text-formatting': Type,
  'html-05-hyperlinks': LinkIcon,
  'html-06-images': ImageIcon,
  'html-07-lists': List,
  'html-08-tables': Table,
  'html-09-forms': TextCursorInput,
  'html-10-profile-page': UserRound,
  'html-11-attributes': Tag,
  'html-12-comments-entities': Braces,
  'html-13-div-span': LayoutTemplate,
  'html-14-semantic-elements': PanelsTopLeft,
  'html-15-figure-caption': Captions,
  'html-16-audio-video': Clapperboard,
  'html-17-details-summary': ChevronsUpDown,
  'html-18-form-controls': ListChecks,
  'html-19-page-metadata': FileCode,
  'html-20-accessibility': Accessibility,
  'html-21-code-and-quotes': Quote,
  'html-22-page-navigation': Navigation,
  'html-project-portfolio': Briefcase,
  'html-project-recipe': ChefHat,
  'html-project-event': CalendarDays,
}

// The course as a flat list of sections: each level's topic groups, then its project.
const SECTIONS = (() => {
  let number = 0
  return HTML_LEVELS.flatMap((level) => {
    const groups = level.lessonGroups.map((group) => ({
      id: group.id,
      level: level.title,
      title: group.title,
      description: group.description,
      tasks: group.taskIds.map((id) => TASKS_BY_ID.get(id)).filter(Boolean),
    }))
    const projects = HTML_PROJECTS_BY_LEVEL[level.id]
    const sections = projects.length
      ? [...groups, {
        id: `projects-${level.id}`,
        level: level.title,
        title: `${level.title} project`,
        description: 'Put these skills together in a complete page.',
        tasks: projects,
      }]
      : groups
    return sections.map((section) => ({ ...section, number: (number += 1) }))
  })
})()

function useCourseProgress() {
  const { user, updateGamification } = useAuth()
  const [state, setState] = useState(() => ({
    userId: user?.id,
    progress: {},
    loading: true,
    error: '',
  }))

  useEffect(() => {
    let active = true
    fetchHtmlProgress()
      .then(({ progress: records, reward }) => {
        // Tasks finished before points existed are paid out the first time progress is loaded.
        if (reward) {
          updateGamification({ points: reward.totalPoints, level: reward.level })
          clearAsyncCache()
        }
        if (!active) return
        setState({
          userId: user?.id,
          progress: Object.fromEntries(records.map((record) => [record.taskId, record])),
          loading: false,
          error: '',
        })
      })
      .catch((reason) => {
        if (active) {
          setState({
            userId: user?.id,
            progress: {},
            loading: false,
            error: getErrorMessage(reason, 'Could not load your HTML learning progress.'),
          })
        }
      })
    return () => { active = false }
  }, [user?.id, updateGamification])

  const hasCurrentUserProgress = state.userId === user?.id
  const progress = hasCurrentUserProgress ? state.progress : {}
  const loading = !hasCurrentUserProgress || state.loading
  const error = hasCurrentUserProgress ? state.error : ''
  const completedCount = HTML_TASKS.filter((task) => progress[task.id]?.completed).length

  return { progress, completedCount, loading, error }
}

const sectionOfTask = (taskId) => SECTIONS.find((section) => section.tasks.some((task) => task.id === taskId))
const countDone = (tasks, progress) => tasks.filter((task) => progress[task.id]?.completed).length

const mono = 'font-mono tabular-nums'
const panel = 'rounded-2xl border border-line bg-surface'

const timeOf = (task) => (task.category === 'project' ? '10–15 min' : '4–5 min')
const dashed = { backgroundImage: 'repeating-linear-gradient(to bottom, var(--line-strong) 0 4px, transparent 4px 9px)' }

/** One lesson as a step on the path: a node on the line, the lesson, and its action. The next one is lit up. */
function LessonStep({ task, step, done, isNext, prevDone, first, last }) {
  const TaskIcon = TASK_ICONS[task.id] ?? Code
  const isProject = task.category === 'project'
  const action = done ? 'Review' : isNext ? 'Start' : 'Open'

  let node
  if (done) {
    node = <span className="grid size-7 place-items-center rounded-full bg-fg text-bg shadow-[0_0_0_4px_var(--surface)]"><Check className="size-3.5" strokeWidth={3} aria-hidden="true" /></span>
  } else if (isNext) {
    node = (
      <span className="relative grid size-8 place-items-center">
        <span className="absolute inset-0 animate-ping rounded-full bg-fg/25 [animation-duration:2.2s] motion-reduce:hidden" />
        <span className={`relative grid size-8 place-items-center rounded-full bg-fg text-[11.5px] font-bold text-bg shadow-[0_0_0_4px_var(--surface),0_0_0_5px_var(--line-strong)] ${mono}`}>{step}</span>
      </span>
    )
  } else {
    node = <span className={`grid size-6 place-items-center rounded-full border border-line-strong bg-surface text-[10px] text-fg-subtle shadow-[0_0_0_4px_var(--surface)] ${mono}`}>{step}</span>
  }

  return (
    <li className="flex gap-3">
      <span className="relative flex w-8 shrink-0 justify-center self-stretch" aria-hidden="true">
        {!first && <span className={`absolute top-0 h-1/2 w-0.5 rounded-full ${prevDone ? 'bg-fg' : ''}`} style={prevDone ? undefined : dashed} />}
        {!last && <span className={`absolute bottom-0 h-1/2 w-0.5 rounded-full ${done ? 'bg-fg' : ''}`} style={done ? undefined : dashed} />}
        <span className="relative z-[1] my-auto">{node}</span>
      </span>
      <Link
        to={`${TOPICS_PATH}/${task.id}`}
        data-task-id={task.id}
        aria-label={`${action} ${task.title}${done ? ', completed' : isNext ? ', up next' : ''}`}
        className={`group my-0.5 flex min-w-0 flex-1 items-center gap-3.5 rounded-xl px-3 py-2.5 transition-colors ${isNext ? 'border border-line-strong bg-surface-2' : 'hover:bg-surface-2'}`}
      >
        <span className={`grid size-10 shrink-0 place-items-center rounded-xl text-fg-muted max-sm:hidden ${isNext ? 'bg-surface' : 'bg-inset'} ${done ? 'opacity-70' : ''}`} aria-hidden="true">
          <TaskIcon className="size-[18px]" strokeWidth={1.75} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className={`truncate text-[14px] font-medium ${done ? 'text-fg-muted' : 'text-fg'}`}>{task.title}</span>
            {isProject && <span className="shrink-0 rounded-full border border-line px-1.5 py-px text-[10.5px] font-medium text-fg-muted">Project</span>}
            {isNext && <span className="shrink-0 rounded-full bg-fg px-2 py-px text-[10.5px] font-semibold text-bg max-sm:hidden">Up next</span>}
          </span>
          <span className="mt-0.5 block truncate text-[12.5px] text-fg-subtle">{task.objectives.slice(0, 2).join('. ')}.</span>
        </span>
        <span className="hidden shrink-0 items-center gap-1.5 text-[12px] text-fg-subtle tabular-nums sm:inline-flex">
          {done ? <span className="inline-flex items-center gap-1 text-success"><Check className="size-3.5" strokeWidth={2.5} aria-hidden="true" />Done</span> : <><Clock className="size-3.5" aria-hidden="true" />{timeOf(task)}</>}
        </span>
        {isNext ? (
          <span className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-cta px-3.5 text-[12.5px] font-medium text-cta-fg transition-opacity group-hover:opacity-90">
            {isProject ? 'Build' : 'Start'} <ArrowRight className="size-3.5" aria-hidden="true" />
          </span>
        ) : (
          <span className="flex h-7 shrink-0 items-center rounded-full text-fg-subtle transition-all duration-200 group-hover:bg-fg group-hover:pl-3 group-hover:text-bg group-focus-visible:bg-fg group-focus-visible:pl-3 group-focus-visible:text-bg">
            <span className="max-w-0 overflow-hidden text-[12px] font-medium whitespace-nowrap transition-all duration-200 group-hover:max-w-20 group-focus-visible:max-w-20">{action}</span>
            <span className="grid size-7 place-items-center"><ArrowRight className="size-3.5" aria-hidden="true" /></span>
          </span>
        )}
      </Link>
    </li>
  )
}

/** A section heading inside the path: its number, title, what it covers, and how much of it is done. */
function SectionHeading({ section, done, known }) {
  const total = section.tasks.length
  const complete = known && done === total
  return (
    <li id={`section-${section.id}`} className="flex scroll-mt-20 items-end gap-3 px-1 pt-5 pb-1.5 first:pt-1">
      <span className="flex w-8 shrink-0 justify-center">
        <span className={`grid h-5 min-w-5 place-items-center rounded-md px-1 text-[10.5px] font-semibold ${mono} ${complete ? 'bg-success-soft text-success' : 'bg-inset text-fg-muted'}`}>{section.number}</span>
      </span>
      <div className="min-w-0 flex-1">
        <h3 className="text-[13.5px] font-semibold tracking-tight text-fg">{section.title}</h3>
        <p className="truncate text-[12px] text-fg-subtle">{section.description}</p>
      </div>
      <span className={`shrink-0 pr-3 text-[12px] ${mono} ${complete ? 'text-success' : 'text-fg-subtle'}`}>{known ? done : 0}/{total}</span>
    </li>
  )
}

const LEVEL_FILTERS = ['All', ...HTML_LEVELS.map((level) => level.title)]

function CourseOverview({ completedCount, progress, loading, error }) {
  const known = !loading && !error
  const nextActivity = HTML_TASKS.find((task) => !progress[task.id]?.completed)
  const [level, setLevel] = useState('All')
  const percent = Math.round((completedCount / HTML_TASKS.length) * 100)
  const lessonsDone = HTML_LESSONS.filter((task) => progress[task.id]?.completed).length
  const projectsDone = HTML_PROJECTS.filter((task) => progress[task.id]?.completed).length
  const shown = SECTIONS.filter((section) => level === 'All' || section.level === level)
  const nextSection = known && nextActivity ? sectionOfTask(nextActivity.id) : null
  const isProject = nextActivity?.category === 'project'
  // Every lesson gets its step number on the whole course, so numbers stay the same when filtering.
  const stepOf = new Map(SECTIONS.flatMap((section) => section.tasks).map((task, i) => [task.id, i + 1]))
  const levelCount = (name) => SECTIONS.filter((section) => name === 'All' || section.level === name).reduce((n, section) => n + section.tasks.length, 0)

  const jumpTo = (section) => {
    if (level !== 'All' && section.level !== level) setLevel('All')
    requestAnimationFrame(() => document.getElementById(`section-${section.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      {/* Where you are in the course and the one thing to do next, in one slim card. */}
      <section aria-label="Continue learning" className={`relative overflow-hidden ${panel}`}>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3 px-4 py-3.5">
          <div className="flex min-w-0 flex-1 basis-72 items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-inset text-xl" aria-hidden="true">🌐</span>
            <div className="min-w-0">
              <h1 className="truncate text-[16px] font-semibold tracking-tight text-fg">HTML basics</h1>
              <p aria-label="Progress" className="mt-0.5 flex min-w-0 items-center gap-1.5 truncate text-[12px] text-fg-subtle tabular-nums">
                <span><span className="font-semibold text-fg">{known ? lessonsDone : 0}</span>/{HTML_LESSONS.length} lessons</span>
                <span aria-hidden="true">·</span>
                <span><span className="font-semibold text-fg">{known ? projectsDone : 0}</span>/{HTML_PROJECTS.length} projects</span>
                <span aria-hidden="true" className="max-sm:hidden">·</span>
                <span className="max-sm:hidden">Live editor and preview</span>
              </p>
            </div>
          </div>

          {known && (nextActivity ? (
            <div className="flex min-w-0 items-center gap-3 max-sm:w-full max-sm:border-t max-sm:border-line max-sm:pt-3">
              <div className="min-w-0 flex-1 sm:max-w-64 sm:text-right">
                <p className="truncate text-[11px] text-fg-subtle">{isProject ? 'Time to build' : completedCount ? 'Up next' : 'Start here'}{nextSection ? ` · ${nextSection.title}` : ''}</p>
                <p className="flex min-w-0 items-center gap-1.5 text-[13px] sm:justify-end">
                  <span className="truncate font-medium text-fg">{nextActivity.title}</span>
                  <span className="shrink-0 text-[11.5px] text-fg-subtle tabular-nums">{timeOf(nextActivity)}</span>
                </p>
              </div>
              <Link to={`${TOPICS_PATH}/${nextActivity.id}`} className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-cta px-3.5 text-[13px] font-medium text-cta-fg transition-opacity hover:opacity-90">
                {isProject ? 'Start project' : completedCount ? 'Continue' : 'Start'} <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            </div>
          ) : (
            <p className="text-[13px] text-success"><span aria-hidden="true">🎉</span> Course complete. Reopen any lesson to practise.</p>
          ))}
        </div>
        <div className="absolute inset-x-0 bottom-0 h-[3px] bg-inset" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={known ? percent : 0} aria-label="HTML course progress">
          <div className="grow-x h-full bg-fg" style={{ width: `${known ? Math.max(percent, completedCount ? 1.5 : 0) : 0}%` }} />
        </div>
      </section>

      {error && <ErrorBlock message={error} />}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_17.5rem] lg:items-start">
        <section aria-labelledby="path-heading" className="min-w-0 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <h2 id="path-heading" className="mr-2 text-[15px] font-semibold tracking-tight text-fg">The HTML path</h2>
            <div role="group" aria-label="Filter by level" className="flex h-9 items-center gap-0.5 overflow-x-auto rounded-lg bg-inset p-0.5 [scrollbar-width:none] max-sm:w-full">
              {LEVEL_FILTERS.map((name) => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={level === name}
                  onClick={() => setLevel(name)}
                  className={`flex h-full shrink-0 items-center gap-1.5 rounded-md px-2.5 text-[12.5px] font-medium transition-colors ${level === name ? 'bg-surface text-fg shadow-[0_0_0_1px_var(--line)]' : 'text-fg-muted hover:text-fg'}`}
                >
                  {name}<span className={`text-fg-subtle ${mono}`}>{levelCount(name)}</span>
                </button>
              ))}
            </div>
          </div>

          <ol className={`p-2 sm:p-3 ${panel}`}>
            {shown.map((section) => {
              const done = countDone(section.tasks, progress)
              return [
                <SectionHeading key={`h-${section.id}`} section={section} done={done} known={known} />,
                ...section.tasks.map((task, i) => {
                  const prev = i > 0 ? section.tasks[i - 1] : null
                  return (
                    <LessonStep
                      key={task.id}
                      task={task}
                      step={stepOf.get(task.id)}
                      done={known && Boolean(progress[task.id]?.completed)}
                      isNext={known && task.id === nextActivity?.id}
                      prevDone={known && Boolean(prev && progress[prev.id]?.completed)}
                      first={i === 0}
                      last={i === section.tasks.length - 1}
                    />
                  )
                }),
              ]
            })}
          </ol>
        </section>

        {/* Side column: the course at a glance, with jumps to each section. */}
        <aside aria-label="Course content" className="space-y-4 max-lg:hidden lg:sticky lg:top-20">
          <nav aria-label="Sections" className={`p-2 ${panel}`}>
            <h2 className="px-2.5 pt-2 pb-1 text-[13px] font-medium text-fg">Course content</h2>
            {HTML_LEVELS.map((lvl) => (
              <div key={lvl.id}>
                <p className="px-2.5 pt-2.5 pb-1 text-[11.5px] font-medium text-fg-subtle">{lvl.title}</p>
                <ul>
                  {SECTIONS.filter((section) => section.level === lvl.title).map((section) => {
                    const done = countDone(section.tasks, progress)
                    const complete = known && done === section.tasks.length
                    const current = nextSection?.id === section.id
                    return (
                      <li key={section.id}>
                        <button type="button" onClick={() => jumpTo(section)} className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left transition-colors hover:bg-surface-2 ${current ? 'bg-surface-2' : ''}`}>
                          <span className={`grid size-5 shrink-0 place-items-center rounded-md text-[10.5px] ${mono} ${complete ? 'bg-success-soft text-success' : current ? 'bg-fg text-bg' : 'bg-inset text-fg-subtle'}`}>
                            {complete ? <Check className="size-3" strokeWidth={3} aria-hidden="true" /> : section.number}
                          </span>
                          <span className={`min-w-0 flex-1 truncate text-[13px] ${current ? 'font-medium text-fg' : 'text-fg-muted'}`}>{section.title}</span>
                          <span className={`shrink-0 text-[11.5px] text-fg-subtle ${mono}`}>{known ? done : 0}/{section.tasks.length}</span>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </div>
            ))}
          </nav>
          <p className="rounded-2xl border border-line bg-surface-2 px-4 py-3 text-[12px] leading-relaxed text-fg-muted">
            <span aria-hidden="true">💡</span> Each lesson: read a short note, edit the code, and watch the live preview. Pass the checks to finish it.
          </p>
        </aside>
      </div>
    </div>
  )
}

export default function HtmlCatalog({ view }) {
  const [searchParams] = useSearchParams()
  const { progress, completedCount, loading, error } = useCourseProgress()
  const legacyTaskId = searchParams.get('task')

  if (view === 'topics') {
    return legacyTaskId && HTML_TASKS.some((task) => task.id === legacyTaskId)
      ? <Navigate to={`${TOPICS_PATH}/${legacyTaskId}`} replace />
      : <Navigate to={COURSE_PATH} replace />
  }

  return <CourseOverview progress={progress} completedCount={completedCount} loading={loading} error={error} />
}

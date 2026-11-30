import { useEffect, useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import {
  Accessibility, ArrowRight, Braces, Briefcase, CalendarDays, Captions, Check, ChefHat, ChevronsUpDown, Clapperboard,
  Clock, Code, FileCode, Heading1, Image as ImageIcon, LayoutTemplate, Link as LinkIcon, List, ListChecks, Navigation,
  PanelsTopLeft, Pilcrow, Play, Quote, Table, Tag, TextCursorInput, Type, UserRound,
} from 'lucide-react'
import { ErrorBlock } from '../components/States'
import ProgressBar from '../components/ProgressBar'
import ProgressRing from '../components/ui/ProgressRing'
import { buttonClasses } from '../components/buttonStyles'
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

function UpNextCard({ nextActivity, completedCount }) {
  if (!nextActivity) {
    return (
      <section aria-label="Continue learning" className={`p-5 ${panel}`}>
        <p className="flex items-center gap-2 text-sm font-medium text-fg"><span aria-hidden="true">🎉</span> Course complete</p>
        <p className="mt-1 text-[13px] text-fg-subtle">Every lesson and project is done. You can reopen any of them to practise again.</p>
      </section>
    )
  }
  const isProject = nextActivity.category === 'project'
  const eyebrow = isProject ? 'Lessons done. Time to build' : completedCount ? 'Start where you left off' : 'Start here'
  const Icon = TASK_ICONS[nextActivity.id] ?? Code
  return (
    <section aria-label="Continue learning" className={`p-5 ${panel}`}>
      <p className="text-xs text-fg-subtle"><span aria-hidden="true">🚀</span> {eyebrow}</p>
      <div className="mt-2 flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-line bg-surface-2 text-fg-muted" aria-hidden="true">
          <Icon className="size-[18px]" strokeWidth={1.75} />
        </span>
        <h2 className="min-w-0 text-lg font-semibold tracking-tight text-fg">{nextActivity.title}</h2>
      </div>
      <p className={`mt-2 flex items-center gap-1.5 text-xs text-fg-subtle ${mono}`}>
        <Clock className="size-3.5" aria-hidden="true" /> {isProject ? '10–15 min' : '4–5 min'}
      </p>
      <Link to={`${TOPICS_PATH}/${nextActivity.id}`} className={buttonClasses({ size: 'lg', fullWidth: true, className: 'mt-5' })}>
        {isProject ? 'Start project' : completedCount ? 'Continue lesson' : 'Start lesson'} <ArrowRight className="size-4" aria-hidden="true" />
      </Link>
    </section>
  )
}

function ProgressCard({ completedCount, known, progress }) {
  const percent = Math.round((completedCount / HTML_TASKS.length) * 100)
  const lessonsDone = HTML_LESSONS.filter((task) => progress[task.id]?.completed).length
  const projectsDone = HTML_PROJECTS.filter((task) => progress[task.id]?.completed).length
  return (
    <section aria-label="Course progress" className={`flex items-center gap-4 p-5 ${panel}`}>
      <ProgressRing percent={known ? percent : 0} size={56} stroke={4} label="HTML course completion">{known ? `${percent}%` : '–'}</ProgressRing>
      <div className="min-w-0">
        <p className={`text-2xl font-semibold tracking-tighter text-fg ${mono}`}>{known ? completedCount : '–'}<span className="ml-1 font-sans text-sm font-normal tracking-normal text-fg-subtle">of {HTML_TASKS.length} done</span></p>
        <p className={`mt-0.5 text-xs text-fg-subtle ${mono}`}>
          {known ? `${lessonsDone}/${HTML_LESSONS.length} lessons · ${projectsDone}/${HTML_PROJECTS.length} projects` : `${HTML_LESSONS.length} lessons · ${HTML_PROJECTS.length} projects`}
        </p>
      </div>
    </section>
  )
}

// The list of every section, grouped by level. It sits in the side column on wide screens.
function SectionList({ activeId, onSelect, progress, known }) {
  const levels = [...new Set(SECTIONS.map((section) => section.level))]
  return (
    <nav aria-label="Course content" className="hidden space-y-3 lg:block">
      <h2 className="text-sm font-medium text-fg">Course content</h2>
      <div className={`max-h-[26rem] overflow-y-auto p-1.5 ${panel}`}>
        {levels.map((level) => (
          <div key={level}>
            <p className="px-2.5 pt-3 pb-1 text-xs font-medium text-fg-subtle first:pt-1.5">{level}</p>
            <ul className="space-y-px">
              {SECTIONS.filter((section) => section.level === level).map((section) => {
                const active = section.id === activeId
                const done = countDone(section.tasks, progress)
                const complete = known && done === section.tasks.length
                return (
                  <li key={section.id}>
                    <button
                      type="button"
                      onClick={() => onSelect(section.id)}
                      aria-current={active ? 'true' : undefined}
                      className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-left transition-colors ${active ? 'bg-surface-2' : 'hover:bg-surface-2'}`}
                    >
                      <span className={`grid size-7 shrink-0 place-items-center rounded-lg font-mono text-xs tabular-nums ${
                        complete ? 'text-success' : active ? 'border border-line-strong bg-surface text-fg' : 'border border-line text-fg-subtle'
                      }`}>
                        {complete ? <Check className="size-4" strokeWidth={2.5} aria-hidden="true" /> : section.number}
                      </span>
                      <span className={`min-w-0 flex-1 truncate text-[13px] ${active ? 'font-medium text-fg' : 'text-fg-muted'}`}>{section.title}</span>
                      <span className="shrink-0 font-mono text-xs text-fg-subtle tabular-nums">{known ? done : 0}/{section.tasks.length}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </div>
    </nav>
  )
}

// On phones the section list becomes a scrollable row of chips above the lessons.
function SectionChips({ activeId, onSelect }) {
  return (
    <nav aria-label="Course sections" className="-mx-4 overflow-x-auto px-4 sm:-mx-6 sm:px-6 lg:hidden">
      <ul className="flex w-max gap-2 pb-1">
        {SECTIONS.map((section) => {
          const active = section.id === activeId
          return (
            <li key={section.id}>
              <button
                type="button"
                onClick={() => onSelect(section.id)}
                aria-current={active ? 'true' : undefined}
                className={`flex h-9 items-center gap-2 rounded-full border px-4 text-[13px] whitespace-nowrap transition-colors ${
                  active ? 'border-fg bg-fg font-medium text-bg' : 'border-line bg-surface text-fg-muted hover:border-line-strong hover:text-fg'
                }`}
              >
                <span className={`text-xs tabular-nums ${active ? 'text-bg/70' : 'text-fg-subtle'}`}>{section.number}</span>
                {section.title}
              </button>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

function LessonRow({ task, done, isNext }) {
  const Icon = TASK_ICONS[task.id] ?? Code
  const isProject = task.category === 'project'
  return (
    <li>
      <Link
        to={`${TOPICS_PATH}/${task.id}`}
        data-task-id={task.id}
        aria-label={`${task.title}${done ? ', completed' : isNext ? ', up next' : ''}`}
        className={`group flex items-center gap-3.5 rounded-xl border border-line px-4 py-2.5 transition-colors hover:border-line-strong hover:bg-surface-2 ${isNext ? 'bg-surface-2' : 'bg-surface'}`}
      >
        <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-line bg-surface-2 text-fg-muted" aria-hidden="true">
          <Icon className="size-[18px]" strokeWidth={1.75} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className={`truncate text-sm font-medium ${done ? 'text-fg-muted' : 'text-fg'}`}>{task.title}</span>
            {isNext && <span className="shrink-0 rounded-full bg-fg px-2 py-px text-[11px] font-medium text-bg">🚀 Up next</span>}
          </span>
          <span className="mt-0.5 line-clamp-1 block text-[13px] leading-snug text-fg-subtle">{task.objectives.slice(0, 2).join('. ')}.</span>
        </span>
        <span className="hidden shrink-0 items-center gap-1.5 font-mono text-xs text-fg-subtle tabular-nums sm:inline-flex">
          <Clock className="size-3.5" aria-hidden="true" /> {isProject ? '10–15 min' : '4–5 min'}
        </span>
        <span className={`grid size-8 shrink-0 place-items-center rounded-full transition-colors ${
          done
            ? 'text-success'
            : isNext
              ? 'bg-cta text-cta-fg'
              : 'border border-line text-fg-muted group-hover:border-cta group-hover:bg-cta group-hover:text-cta-fg'
        }`} aria-hidden="true">
          {done ? <Check className="size-[18px]" strokeWidth={2.5} /> : <Play className="size-3.5 fill-current" />}
        </span>
      </Link>
    </li>
  )
}

function SectionPanel({ section, progress, known, nextId }) {
  const done = countDone(section.tasks, progress)
  const percent = section.tasks.length ? Math.round((done / section.tasks.length) * 100) : 0
  return (
    <section aria-labelledby="section-title" className="overflow-hidden rounded-2xl border border-line bg-surface">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-4 sm:px-5">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-line bg-surface-2 font-mono text-[13px] font-medium text-fg tabular-nums" aria-hidden="true">
          {section.number}
        </span>
        <div className="min-w-0 flex-1 basis-56">
          <h2 id="section-title" className="text-sm font-medium text-fg">{section.title}</h2>
          <p className="text-[13px] text-fg-subtle">{section.description}</p>
        </div>
        <div className="w-full sm:w-40">
          <p className="font-mono text-xs text-fg-subtle tabular-nums sm:text-right">{known ? done : 0} / {section.tasks.length} completed</p>
          <div className="mt-1.5"><ProgressBar percent={known ? percent : 0} label={`${section.title} progress`} /></div>
        </div>
      </div>
      <ol className="space-y-2 border-t border-line p-3">
        {section.tasks.map((task) => (
          <LessonRow key={task.id} task={task} done={Boolean(progress[task.id]?.completed)} isNext={known && task.id === nextId} />
        ))}
      </ol>
    </section>
  )
}

function CourseOverview({ completedCount, progress, loading, error }) {
  const known = !loading && !error
  const nextActivity = HTML_TASKS.find((task) => !progress[task.id]?.completed)
  // The learner's own pick wins; otherwise show the section they are working on.
  const [picked, setPicked] = useState(null)
  const currentSection = (known && nextActivity && sectionOfTask(nextActivity.id)) || SECTIONS[0]
  const activeSection = SECTIONS.find((section) => section.id === picked) ?? currentSection

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="flex items-center gap-4">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl sm:size-14 border border-line bg-surface text-2xl sm:text-3xl" aria-hidden="true">🌐</span>
        <div className="min-w-0">
          <h1 className="text-xl font-semibold tracking-tighter text-fg sm:text-2xl">HTML basics</h1>
          <p className="mt-0.5 text-sm text-fg-muted">Build web pages step by step. Short lessons with a live editor and preview.</p>
        </div>
      </header>

      {error && <ErrorBlock message={error} />}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <div className="min-w-0 space-y-4">
          <SectionChips activeId={activeSection.id} onSelect={setPicked} />
          <SectionPanel section={activeSection} progress={progress} known={known} nextId={nextActivity?.id} />
        </div>

        {/* Side column: the next step first (also first on phones), then progress and the section list. */}
        <div className="grid gap-6 max-lg:order-first md:max-lg:grid-cols-2 lg:block lg:space-y-6">
          {known && <UpNextCard nextActivity={nextActivity} completedCount={completedCount} />}
          <ProgressCard completedCount={completedCount} known={known} progress={progress} />
          <SectionList activeId={activeSection.id} onSelect={setPicked} progress={progress} known={known} />
        </div>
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

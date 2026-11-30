import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { fetchTopicTasks } from '../api/tasks'
import useAsync from '../hooks/useAsync'
import { LoadingBlock, ErrorBlock, EmptyState } from '../components/States'
import QuestionList from '../components/QuestionList'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import ProgressRing from '../components/ui/ProgressRing'
import Tabs from '../components/ui/Tabs'
import { DifficultyBadge } from '../components/Badges'
import { buttonClasses } from '../components/buttonStyles'
import { taskPath, topicPath } from '../utils/languageRoutes'
import ConceptSection from '../components/ide/ConceptSection'
import { getConceptsForTask, getLanguageLabel } from '../data/programmingConcepts'
import { topicEmoji } from '../utils/topicEmoji'
import '../components/ide/documentation.css'

const mono = 'font-mono tabular-nums'
const panel = 'rounded-2xl border border-line bg-surface'

function getDifficultyLabel(topic) {
  const { easy = 0, medium = 0, hard = 0 } = topic.difficulty || {}
  if (topic.total > 0 && easy === topic.total) return topic.order === 1 ? 'Beginner' : 'Easy'
  if (hard > 0) return medium > 0 || easy > 0 ? 'All levels' : 'Advanced'
  return 'Intermediate'
}

function BackLink({ to }) {
  return (
    <Link to={to} className="inline-flex items-center gap-1.5 text-[13px] text-fg-muted transition-colors hover:text-fg">
      <ArrowLeft className="size-4" aria-hidden="true" /> All topics
    </Link>
  )
}

function Fact({ label, value }) {
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-2.5">
      <dt className="text-[13px] text-fg-subtle">{label}</dt>
      <dd className={`text-[13px] font-medium text-fg ${mono}`}>{value}</dd>
    </div>
  )
}

export default function TopicDetail({ language = 'c' }) {
  const { category } = useParams()
  const prefix = language === 'c' ? '' : `/${language}`
  const { data, loading, error } = useAsync(() => fetchTopicTasks(language, category), `topic-${language}-${category}`)
  const [selectedTab, setSelectedTab] = useState({ category: null, id: 'questions' })

  const topic = data?.categories.find((item) => item.slug === category)
  const tasks = useMemo(
    () => data?.tasks.filter((task) => task.category === category) || [],
    [data, category],
  )
  const concepts = useMemo(() => {
    const unique = new Map()
    tasks.forEach((task) => {
      getConceptsForTask(task).forEach((item) => {
        if (!unique.has(item.id)) unique.set(item.id, { ...item, index: unique.size + 1 })
      })
    })
    return [...unique.values()]
  }, [tasks])
  const activeTab = selectedTab.category === category ? selectedTab.id : 'questions'
  const selectTab = (id) => setSelectedTab({ category, id })

  if (loading) return <LoadingBlock label="Loading questions…" />
  if (error) return <ErrorBlock message={error} />

  if (!topic) {
    return (
      <EmptyState title="Topic not found" text="This topic does not exist.">
        <Link to={prefix || '/tasks'} className="text-[13px] font-medium text-fg underline-offset-2 hover:underline">
          Back to topics
        </Link>
      </EmptyState>
    )
  }

  if (topic.locked) {
    return (
      <div className="mx-auto max-w-3xl">
        <BackLink to={prefix || '/tasks'} />
        <div className="mt-6 rounded-2xl border border-warn/40 bg-warn-soft p-6">
          <h2 className="text-lg font-semibold tracking-tight text-fg"><span aria-hidden="true">🔒</span> {topic.name} is locked</h2>
          <p className="mt-2 text-sm text-fg-muted">
            The first 10 questions are free. Ask your admin to unlock this language to open the remaining topics.
          </p>
        </div>
      </div>
    )
  }

  const completed = topic.completed || 0
  const total = topic.total || tasks.length
  const percent = topic.percent || 0
  const remaining = Math.max(total - completed, 0)
  const languageName = getLanguageLabel(language)
  const difficultyLabel = getDifficultyLabel(topic)
  const minutes = Math.max(10, total * 2)

  const tabs = [
    { value: 'questions', label: 'Questions', count: total },
    { value: 'learn', label: 'Learn & docs' },
  ]
  const nextTask = tasks.find((task) => task.slug === topic.nextSlug && task.status !== 'completed')
    ?? tasks.find((task) => task.status !== 'completed')
    ?? null
  const attempted = nextTask?.status === 'attempted'
  // The topic after this one (by roadmap order) that the student can open.
  const nextTopic = data.categories
    .filter((item) => !item.locked && item.order > topic.order && item.total > 0)
    .sort((a, b) => a.order - b.order)[0]

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <BackLink to={prefix || '/tasks'} />

      <header className="flex items-center gap-4">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl sm:size-14 border border-line bg-surface text-2xl sm:text-3xl" aria-hidden="true">{topicEmoji(category)}</span>
        <div className="min-w-0">
          <h2 className="text-xl font-semibold tracking-tighter text-fg sm:text-2xl">{topic.name}</h2>
          <p className="mt-0.5 text-sm text-fg-muted">{topic.description}</p>
          <p className="mt-2 flex flex-wrap gap-1.5 text-xs text-fg-muted">
            {[languageName, difficultyLabel, `${total} questions`, `about ${minutes} min`].map((chip) => (
              <span key={chip} className="rounded-full border border-line bg-surface px-2.5 py-0.5">{chip}</span>
            ))}
          </p>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <div className="min-w-0 space-y-6">
          <Tabs label="Topic sections" items={tabs} value={activeTab} onChange={selectTab} />

          {activeTab === 'questions' && (
            <section aria-label="Topic questions">
              <QuestionList
                tasks={tasks}
                topicNames={{}}
                language={language}
                pageSize={9}
                hideStatusFilter
                hideSort
                hideSummary
                featuredSlug={completed < total ? topic.nextSlug : null}
                emptyState={
                  <EmptyState title="No questions yet" text="Questions for this topic are on the way. Check back soon." />
                }
              />
            </section>
          )}

          {activeTab === 'learn' && (
            <section aria-labelledby="topic-learn-heading" className="max-w-3xl">
              <h3 id="topic-learn-heading" className="text-sm font-medium text-fg">Concepts for {topic.name}</h3>
              <p className="mt-1 mb-4 text-[13px] text-fg-subtle">
                Short, reusable lessons connected to the questions in this topic. Examples teach the building blocks without revealing complete answers.
              </p>
              {concepts.length > 0 ? (
                <div className="docs-concept-list">
                  {concepts.map((concept, index) => (
                    <ConceptSection
                      key={concept.id}
                      concept={{ ...concept, index: index + 1 }}
                      defaultOpen={index === 0}
                    />
                  ))}
                </div>
              ) : (
                <EmptyState title="Lessons are coming soon" text={`Learning notes for ${topic.name} will be available here.`} />
              )}
            </section>
          )}
        </div>

        {/* Side column: the next step first (also first on phones), then progress and facts. */}
        <div className="grid gap-6 max-lg:order-first md:max-lg:grid-cols-2 lg:block lg:space-y-6">
          <section aria-label="Continue learning" className={`p-5 ${panel}`}>
            {nextTask ? (
              <>
                <p className="text-xs text-fg-subtle"><span aria-hidden="true">🚀</span> {attempted ? 'Continue where you stopped' : completed > 0 ? 'Up next in this topic' : 'Start with'}</p>
                <h3 className="mt-2 text-lg font-semibold tracking-tight text-fg">{nextTask.title}</h3>
                <p className="mt-2 flex items-center gap-2 text-[13px] text-fg-muted">
                  Question {nextTask.questionOrder} <DifficultyBadge level={nextTask.difficulty} />
                </p>
                <Link to={taskPath(language, nextTask.slug)} className={buttonClasses({ size: 'lg', fullWidth: true, className: 'mt-5' })}>
                  {attempted ? 'Continue' : 'Start'} question <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </>
            ) : (
              <>
                <p className="flex items-center gap-2 text-sm font-medium text-fg">
                  <span aria-hidden="true">🎉</span> Topic complete
                </p>
                <p className="mt-1 text-[13px] text-fg-subtle">You solved every question here. Nice work.</p>
                {nextTopic && (
                  <Link to={topicPath(language, nextTopic.slug)} className={buttonClasses({ size: 'lg', fullWidth: true, className: 'mt-4' })}>
                    Next: {nextTopic.name} <ArrowRight className="size-4" aria-hidden="true" />
                  </Link>
                )}
              </>
            )}
          </section>

          <section aria-label="Topic progress" className={`flex items-center gap-4 p-5 ${panel}`}>
            <ProgressRing percent={percent} size={56} stroke={4} label={`${topic.name} progress`}>{percent}%</ProgressRing>
            <div className="min-w-0">
              <p className={`text-2xl font-semibold tracking-tighter text-fg ${mono}`}>{completed}<span className="ml-1 font-sans text-sm font-normal tracking-normal text-fg-subtle">of {total} solved</span></p>
              <p className={`mt-0.5 text-xs text-fg-subtle ${mono}`}>{remaining} left</p>
            </div>
          </section>

          <section aria-label="About this topic" className="space-y-3 md:max-lg:col-span-2">
            <h2 className="text-sm font-medium text-fg">About this topic</h2>
            <dl className={`divide-y divide-line overflow-hidden ${panel}`}>
              <Fact label="Level" value={difficultyLabel} />
              <Fact label="Questions" value={total} />
              <Fact label="Estimated time" value={`~${minutes} min`} />
              {nextTopic && completed > 0 && nextTask && (
                <div className="px-4 py-2.5">
                  <Link to={topicPath(language, nextTopic.slug)} className="group flex items-center justify-between gap-3 text-[13px] text-fg-muted transition-colors hover:text-fg">
                    <span className="min-w-0 truncate">Next topic: {nextTopic.name}</span>
                    <ArrowRight className="size-3.5 shrink-0 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                  </Link>
                </div>
              )}
            </dl>
          </section>
        </div>
      </div>
    </div>
  )
}

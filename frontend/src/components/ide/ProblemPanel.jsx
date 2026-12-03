import { useRef, useState } from 'react'
import { fetchTaskSolution } from '../../api/tasks'
import { getErrorMessage } from '../../api/client'
import { Check, ChevronDown, Copy, EyeOff, FileText, Lightbulb, Lock, Sparkles, Users, Zap } from 'lucide-react'
import Solutions from './Solutions'
import { Faces } from '../Social'
import { splitDescription } from '../../utils/splitDescription'
import Icon, { icons } from '../Icon'
import DocumentationDrawer from './DocumentationDrawer'
import { Link } from 'react-router-dom'

function WorkedSolution({ solution, language }) {
  const isLanguageSolution = language !== 'c'
  const commentLines = solution.notes.split('\n').flatMap((paragraph) => {
    const words = paragraph.split(/\s+/)
    const lines = []
    let line = ''
    for (const word of words) {
      if (line && `${line} ${word}`.length > 76) {
        lines.push(line)
        line = word
      } else {
        line = line ? `${line} ${word}` : word
      }
    }
    if (line) lines.push(line)
    return lines
  })

  return (
    <div className="overflow-hidden rounded-card border border-line bg-bg">
      <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
        <span className="text-xs font-medium text-fg">
          {isLanguageSolution
            ? `Guided ${language === 'javascript' ? 'JavaScript' : 'Python'} solution`
            : 'Worked C solution'}
        </span>
        <span className="rounded-md bg-surface-2 px-2 py-1 font-mono text-xs text-fg-muted">
          {language === 'javascript' ? 'JS' : language === 'python' ? 'Py' : 'C'}
        </span>
      </div>
      {solution.solution && (
        <div className="border-t border-line px-4 py-3">
          <p className="mb-2 text-xs font-medium text-fg-muted">
            {isLanguageSolution ? 'Solution code' : 'Complete solution'}
          </p>
          <pre className="max-h-96 overflow-auto rounded-control bg-surface-2 p-3 font-mono text-sm leading-6 text-fg">
            <code>{solution.solution}</code>
          </pre>
        </div>
      )}
      <div className="border-t border-line bg-surface px-4 py-3">
        <p className="mb-2 text-xs font-medium text-fg-muted">
          {isLanguageSolution ? 'Solution walkthrough' : 'Commented walkthrough'}
        </p>
        {isLanguageSolution ? (
          <p className="whitespace-pre-line text-sm leading-relaxed text-fg-muted">{solution.notes}</p>
        ) : (
          <pre className="overflow-x-auto whitespace-pre-wrap font-mono text-xs leading-5 text-fg-muted">
            {commentLines.map((line) => `// ${line}`).join('\n')}
          </pre>
        )}
      </div>
    </div>
  )
}

// Renders `inline code` segments from the plain-text description.
export function Description({ text }) {
  return text.split('\n').map((line, i) => (
    <p key={i} className={line ? 'mb-3 text-fg' : ''}>
      {line.split(/(`[^`]+`)/g).map((part, j) =>
        part.startsWith('`') ? (
          <code key={j} className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-[0.9em] whitespace-nowrap text-accent-text">
            {part.slice(1, -1)}
          </code>
        ) : (
          part
        ),
      )}
    </p>
  ))
}

const POINTS = { Easy: 10, Medium: 20, Hard: 30 }
const LEVEL_TEXT = { Easy: 'text-success', Medium: 'text-warn', Hard: 'text-danger' }
const LEVEL_DOT = { Easy: 'bg-success', Medium: 'bg-warn', Hard: 'bg-danger' }
function CopyButton({ text, label }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 1200)
    } catch { /* the text can still be selected by hand */ }
  }
  return (
    <button type="button" onClick={copy} aria-label={copied ? 'Copied' : `Copy ${label}`} title={copied ? 'Copied' : 'Copy'} className="grid size-6 place-items-center rounded-md text-fg-subtle opacity-0 transition-opacity group-hover:opacity-100 hover:bg-surface-2 hover:text-fg focus-visible:opacity-100">
      {copied ? <Check className="size-3.5 text-success" aria-hidden="true" /> : <Copy className="size-3.5" aria-hidden="true" />}
    </button>
  )
}

/** An input and its expected output side by side, LeetCode-style. */
function IoPair({ input, output }) {
  const cell = (label, text, empty) => (
    <div className="group min-w-0">
      <div className="flex h-7 items-center justify-between px-3">
        <span className="text-[11.5px] font-medium text-fg-subtle">{label}</span>
        {text && <CopyButton text={text} label={label.toLowerCase()} />}
      </div>
      {text
        ? <pre className="overflow-x-auto px-3 pb-3 font-mono text-[13px] leading-relaxed text-fg">{text}</pre>
        : <p className="px-3 pb-3 text-[13px] text-fg-subtle italic">{empty}</p>}
    </div>
  )
  return (
    <div className="grid overflow-hidden rounded-xl border border-line bg-bg sm:grid-cols-2 sm:divide-x divide-line max-sm:divide-y">
      {cell('Input', input, 'No input')}
      {cell('Expected output', output, 'Nothing printed')}
    </div>
  )
}

const sectionTitle = 'mb-2 text-[12px] font-semibold tracking-wide text-fg-subtle uppercase'

export default function ProblemPanel({ task, status, onAskAi, social = null, view: shownView, onViewChange }) {
  const [hintOpen, setHintOpen] = useState(false)
  const [solutionOpen, setSolutionOpen] = useState(false)
  const [solutionLoading, setSolutionLoading] = useState(false)
  const [solutionError, setSolutionError] = useState('')
  const [solution, setSolution] = useState(null)
  const [docsOpen, setDocsOpen] = useState(false)
  const [caseIndex, setCaseIndex] = useState(0)
  // Description or Solutions (how other learners solved it).
  const [ownView, setOwnView] = useState('description')
  const view = shownView ?? ownView
  const setView = onViewChange ?? setOwnView
  const docsTriggerRef = useRef(null)

  const toggleSolution = async () => {
    if (solutionOpen) {
      setSolutionOpen(false)
      return
    }
    setSolutionOpen(true)
    if (solution) return

    setSolutionLoading(true)
    setSolutionError('')
    try {
      setSolution(await fetchTaskSolution(task.slug))
    } catch (error) {
      setSolutionError(getErrorMessage(error, 'Could not load the worked solution'))
    } finally {
      setSolutionLoading(false)
    }
  }

  const guideLesson = task.guide
  const { body, specs } = splitDescription(task.description)
  const solved = status === 'completed'
  const points = POINTS[task.difficulty] ?? 10
  const solvers = social?.solvers ?? 0
  const cases = task.sampleTests ?? []
  const activeCase = cases[Math.min(caseIndex, cases.length - 1)]
  const quiet = 'inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-[12.5px] font-medium text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg'

  const tabs = [
    ['description', 'Description', FileText, null],
    ['solutions', 'Solutions', Users, solved
      ? (social && solvers > 0 && <span className="rounded-full bg-inset px-1.5 font-mono text-[11px] text-fg-muted tabular-nums">{solvers}</span>)
      : <Lock className="size-3 text-fg-subtle" aria-label="Solve it to unlock" />],
  ]

  return (
    <div className="text-sm leading-relaxed">
      <div role="tablist" aria-label="Question" className="z-10 flex gap-4 border-b border-line bg-surface px-5 lg:sticky lg:top-0">
        {tabs.map(([id, label, TabIcon, extra]) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`problem-tab-${id}`}
            aria-selected={view === id}
            aria-controls="problem-view"
            onClick={() => setView(id)}
            className={`-mb-px inline-flex h-10 items-center gap-1.5 border-b-2 text-[13px] font-medium transition-colors ${view === id ? 'border-fg text-fg' : 'border-transparent text-fg-muted hover:text-fg'}`}
          >
            <TabIcon className="size-3.5" aria-hidden="true" />{label}{extra}
          </button>
        ))}
      </div>

      <div id="problem-view" role="tabpanel" aria-labelledby={`problem-tab-${view}`}>
      {view === 'solutions' ? (
        <div className="p-5"><Solutions task={task} status={status} onBack={() => setView('description')} /></div>
      ) : (
      <div className="space-y-6 p-5">
      <header className="space-y-2.5">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-[20px] leading-tight font-semibold tracking-tight text-fg">
            {task.questionOrder && <span className="mr-2 font-mono text-[15px] font-normal text-fg-subtle tabular-nums">{task.questionOrder}.</span>}
            {task.title}
          </h2>
          <div className="-mr-1.5 -mt-0.5 flex shrink-0 items-center">
            {onAskAi && (
              <button type="button" onClick={onAskAi} title="Open ChatGPT with this question and your code. It explains the answer in beginner words." className={quiet}>
                <Sparkles className="size-4" aria-hidden="true" /><span className="max-xl:hidden">Ask AI</span><span className="sr-only xl:hidden">Ask ChatGPT</span>
              </button>
            )}
            <button
              ref={docsTriggerRef}
              type="button"
              className={quiet}
              onClick={() => setDocsOpen(true)}
              aria-haspopup="dialog"
              aria-expanded={docsOpen}
              aria-controls="documentation-drawer"
            >
              <Icon d={icons.bookOpen} className="size-4" />
              <span>Docs</span>
            </button>
          </div>
        </div>

        {/* Level, reward, your status and who else solved it, in one line. */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[12.5px]">
          <span className={`inline-flex items-center gap-1.5 font-medium ${LEVEL_TEXT[task.difficulty] ?? 'text-fg-muted'}`}>
            <span className={`size-1.5 rounded-full ${LEVEL_DOT[task.difficulty] ?? 'bg-line-strong'}`} aria-hidden="true" />{task.difficulty}
          </span>
          <span className={`rounded-full px-2 py-px font-mono text-[11.5px] font-semibold tabular-nums ${solved ? 'bg-success-soft text-success' : 'bg-inset text-fg'}`}>
            {solved ? `✓ ${points} pts earned` : `+${points} pts`}
          </span>
          {status === 'attempted' && <span className="text-warn">Started</span>}
          {social && (solvers > 0 ? (
            <span className="inline-flex items-center gap-1.5 text-fg-muted">
              <Faces people={(social.faces ?? []).slice(0, 3)} size="size-5 text-[7.5px] tracking-tight" />
              <span className="tabular-nums"><span className="font-semibold text-fg">{solvers}</span> solved{!solved && ` · be #${solvers + 1}`}</span>
            </span>
          ) : !solved && (
            <span className="inline-flex items-center gap-1 font-medium text-warn"><Zap className="size-3.5" aria-hidden="true" />Nobody solved this yet. Be the first</span>
          ))}
          <span className="sr-only">{solved ? 'Solved' : status === 'attempted' ? 'Attempted' : 'To do'}</span>
        </div>

        {guideLesson && (
          <Link to={`/python/guide/${guideLesson.slug}`} className="inline-flex items-center gap-1.5 text-xs font-medium text-accent-text hover:underline">
            New to this? Read lesson {guideLesson.n}: {guideLesson.title}
          </Link>
        )}
      </header>

      <section aria-label="Problem" className="text-[14.5px] leading-[1.7] [&>p:last-child]:mb-0">
        <Description text={body} />
      </section>

      {specs.length > 0 && (
        <dl className="grid gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-2">
          {specs.map((spec) => (
            <div key={spec.label} className="bg-surface px-3.5 py-3">
              <dt className="text-[11.5px] font-medium text-fg-subtle">{spec.label}</dt>
              <dd className="mt-0.5 text-[13px] text-fg [&_p:last-child]:mb-0 [&_p]:mb-1"><Description text={spec.text} /></dd>
            </div>
          ))}
        </dl>
      )}

      <section aria-label="Example">
        <h3 className={sectionTitle}>Example</h3>
        <IoPair input={task.exampleInput} output={task.exampleOutput} />
      </section>

      {task.hint && (
        <section className={`overflow-hidden rounded-xl border transition-colors ${hintOpen ? 'border-line-strong bg-surface-2' : 'border-line border-dashed'}`}>
          <button
            type="button"
            onClick={() => setHintOpen((open) => !open)}
            aria-expanded={hintOpen}
            className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-[13px] font-medium text-fg transition-colors hover:bg-surface-2"
          >
            <Lightbulb className="size-4 text-warn" aria-hidden="true" />
            <span className="flex-1">{hintOpen ? 'Hint' : 'Stuck? Get a hint'}</span>
            {hintOpen ? <EyeOff className="size-3.5 text-fg-subtle" aria-hidden="true" /> : <ChevronDown className="size-4 text-fg-subtle" aria-hidden="true" />}
          </button>
          {hintOpen && (
            <div className="border-t border-line px-3.5 py-3 text-[13px] leading-relaxed text-fg-muted [&>p:last-child]:mb-0">
              <Description text={task.hint} />
              {task.solutionAvailable && (
                <div className="mt-3 border-t border-line pt-3">
                  <button
                    type="button"
                    onClick={toggleSolution}
                    aria-expanded={solutionOpen}
                    className="text-[13px] font-medium text-fg underline underline-offset-4 hover:no-underline"
                  >
                    {solutionOpen
                      ? 'Hide solution'
                      : task.language === 'c'
                        ? 'Still stuck? Show worked answer'
                        : 'Still stuck? Show solution'}
                  </button>
                  {solutionOpen && (
                    <div className="mt-3 space-y-3">
                      {solutionLoading && <p role="status" className="text-sm text-fg-muted">Loading worked answer…</p>}
                      {solutionError && <p role="alert" className="text-sm text-danger">{solutionError}</p>}
                      {solution && <WorkedSolution solution={solution} language={task.language} />}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {task.constraints.length > 0 && (
        <section>
          <h3 className={sectionTitle}>Constraints</h3>
          <ul className="flex flex-wrap gap-1.5">
            {task.constraints.map((c) => (
              <li key={c} className="rounded-md bg-inset px-2 py-1 font-mono text-[12px] text-fg-muted">{c}</li>
            ))}
          </ul>
        </section>
      )}

      {cases.length > 0 && (
        <section aria-label="Sample test cases">
          <div className="mb-2 flex items-center justify-between gap-3">
            <h3 className={`${sectionTitle} mb-0`}>Test cases</h3>
            {task.hiddenTestCount > 0 && (
              <span className="text-[11.5px] text-fg-subtle tabular-nums" title="Submit checks these too">+ {task.hiddenTestCount} hidden</span>
            )}
          </div>
          {cases.length > 1 && (
            <div role="tablist" aria-label="Test case" className="mb-2 flex gap-1">
              {cases.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  role="tab"
                  aria-selected={i === caseIndex}
                  onClick={() => setCaseIndex(i)}
                  className={`h-7 rounded-md px-2.5 text-[12px] font-medium transition-colors ${i === caseIndex ? 'bg-surface-2 text-fg shadow-[0_0_0_1px_var(--line)]' : 'text-fg-muted hover:text-fg'}`}
                >
                  Case {i + 1}
                </button>
              ))}
            </div>
          )}
          {activeCase && <IoPair input={activeCase.input} output={activeCase.expectedOutput} />}
        </section>
      )}
      </div>
      )}
      </div>

      <DocumentationDrawer
        task={task}
        open={docsOpen}
        onClose={() => setDocsOpen(false)}
        triggerRef={docsTriggerRef}
      />
    </div>
  )
}

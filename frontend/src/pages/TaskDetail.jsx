import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { fetchTask, fetchTopicSocial } from '../api/tasks'
import { runCode, submitSolution } from '../api/execute'
import { needsInput } from '../utils/inputDetection'
import { getErrorMessage } from '../api/client'
import useAsync from '../hooks/useAsync'
import { useTheme } from '../context/ThemeContext'
import { EditorSkeleton, ErrorBlock } from '../components/States'
import Icon, { icons } from '../components/Icon'
import Button from '../components/Button'
import Select from '../components/ui/Select'
import { useToast } from '../components/ui/Toast'
import { Check, ChevronRight, CircleCheck, CircleX, Copy, Info, Minus, Play, Plus, RotateCcw, WrapText } from 'lucide-react'
import Spinner from '../components/Spinner'
import ProblemPanel from '../components/ide/ProblemPanel'
import CodeEditor from '../components/ide/CodeEditor'
import ConsolePanel from '../components/ide/ConsolePanel'
import StuckHelp from '../components/ide/StuckHelp'
import HintNudge from '../components/ide/HintNudge'
import NextStep from '../components/ide/NextStep'
import QuestionProgress from '../components/ide/QuestionProgress'
import RewardCard from '../components/ide/RewardCard'
import { openChatGpt } from '../utils/askChatGpt'
import ResizeHandle from '../components/ide/ResizeHandle'
import { rememberTask } from '../utils/lastTask'
import { topicPath } from '../utils/languageRoutes'
import ConfirmModal from '../components/ConfirmModal'
import { useAuth } from '../context/AuthContext'

const clamp = (n, min, max) => Math.min(Math.max(n, min), max)
const draftKey = (userId, slug) => `virvese:draft:${userId}:${slug}`
const editorThemeKey = 'virvese:python-editor-theme'
const editorLigaturesKey = 'virvese:editor-ligatures'
const editorThemeOptions = ['app', 'virverse-vscode-dark', 'virverse-one-dark', 'virverse-dracula']
const isMac = typeof navigator !== 'undefined' && /Mac/i.test(navigator.platform)

// Small badges for the moment: what the student just did on this question.
function earnedBadges({ fails, attempt, firstSubmit, reward }) {
  const wasCompileError = attempt && (attempt.kind === 'run' ? attempt.run?.status : attempt.submission?.status) === 'Compilation Error'
  const list = []
  if (reward && reward.totalPoints === reward.points) list.push({ emoji: '🎓', text: 'First solve ever!' })
  if (fails === 0 && firstSubmit) list.push({ emoji: '⚡', text: 'First try!' })
  if (fails > 0 && wasCompileError) list.push({ emoji: '🐛', text: 'Bug squashed' })
  if (fails >= 3) list.push({ emoji: '💪', text: 'You did not give up' })
  return list.slice(0, 3)
}

// The latest run or submit, in one line: shown next to the Run/Submit buttons so right or wrong is visible without scrolling.
function latestVerdict(kind, run, test) {
  if (kind === 'run') {
    if (run.running) return { tone: 'busy', text: 'Running…' }
    if (run.runError) return { tone: 'bad', text: 'Could not run' }
    if (!run.result) return null
    if (run.result.status === 'Success') return { tone: 'info', text: 'Ran fine. Submit to check it' }
    return { tone: 'bad', text: run.result.status }
  }
  if (kind === 'submit') {
    if (test.submitting) return { tone: 'busy', text: 'Checking your answer…' }
    if (test.submitError) return { tone: 'bad', text: 'Could not submit' }
    const s = test.submission
    if (!s) return null
    if (s.status === 'Accepted') return { tone: 'good', text: `Correct! ${s.passedCount}/${s.totalCount} tests passed` }
    if (s.status === 'Compilation Error') return { tone: 'bad', text: 'Compilation error' }
    return { tone: 'bad', text: `${s.status}: ${s.passedCount}/${s.totalCount} passed` }
  }
  return null
}

const VERDICT_STYLE = {
  good: 'border-success/40 bg-success-soft text-success',
  bad: 'border-danger/40 bg-danger-soft text-danger',
  info: 'border-line bg-surface-2 text-fg-muted',
  busy: 'border-line bg-surface-2 text-fg-muted',
}
const VERDICT_DOT = { good: 'bg-success', bad: 'bg-danger', info: 'bg-fg-subtle', busy: 'animate-pulse bg-accent' }

function VerdictChip({ verdict, onClick }) {
  const icon = verdict.tone === 'busy' ? <Spinner className="size-3.5" />
    : verdict.tone === 'good' ? <CircleCheck className="size-3.5" aria-hidden="true" />
    : verdict.tone === 'bad' ? <CircleX className="size-3.5" aria-hidden="true" />
    : <Info className="size-3.5" aria-hidden="true" />
  return (
    <button
      type="button"
      onClick={onClick}
      title="Show the details"
      className={`anim-fade-up inline-flex h-8 max-w-full items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-opacity hover:opacity-80 ${VERDICT_STYLE[verdict.tone]}`}
    >
      {icon}
      <span className="truncate">{verdict.text}</span>
    </button>
  )
}

function Workspace({ task, assignmentId }) {
  // Drafts are kept per task so code survives tab switches and page reloads.
  const { user, updateGamification } = useAuth()
  const [code, setCode] = useState(() => localStorage.getItem(draftKey(user.id, task.slug)) ?? task.starterCode)
  const [stdin, setStdin] = useState('')
  const [tab, setTab] = useState('input')
  // Below the desktop width the problem, the code and the output take turns on screen, instead of one long page.
  // On desktop all three are visible and this is ignored.
  const [pane, setPane] = useState('problem')
  // Whether the student opened the hint from the results after a failed submit. It stays open for later tries.
  const [hintShown, setHintShown] = useState(false)
  // Which of Run or Submit happened last, so the verdict line shows that one.
  const [lastKind, setLastKind] = useState(null)
  const [inputNotice, setInputNotice] = useState('')
  const { theme, toggle: toggleTheme } = useTheme()

  const [fontSize, setFontSize] = useState(() => Number(localStorage.getItem('virvese:editor-font')) || 14)
  const [wrap, setWrap] = useState(() => localStorage.getItem('virvese:editor-wrap') === '1')
  const [editorTheme, setEditorTheme] = useState(() => {
    const saved = localStorage.getItem(editorThemeKey)
    return editorThemeOptions.includes(saved) ? saved : 'app'
  })
  const [fontLigatures, setFontLigatures] = useState(() => localStorage.getItem(editorLigaturesKey) === '1')
  const [cursorPosition, setCursorPosition] = useState({ line: 1, column: 1 })
  const [formatting, setFormatting] = useState(false)
  const editorRef = useRef(null)
  const [copied, setCopied] = useState(false)
  const { show } = useToast()
  const setToast = (message, tone) => show(message, { tone })

  useEffect(() => rememberTask(user.id, task.slug, task.title), [user.id, task.slug, task.title])
  // How many other people solved this question. Optional: the page works without it.
  const { data: social } = useAsync(
    () => (task.category ? fetchTopicSocial(task.language, task.category).catch(() => null) : Promise.resolve(null)),
    `topic-social-${task.language}-${task.category}`,
  )

  const changeFont = (delta) =>
    setFontSize((f) => {
      const next = clamp(f + delta, 10, 24)
      localStorage.setItem('virvese:editor-font', String(next))
      return next
    })

  const toggleWrap = () =>
    setWrap((w) => {
      localStorage.setItem('virvese:editor-wrap', w ? '0' : '1')
      return !w
    })

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      setToast('Could not copy. Select the code and press Ctrl/Cmd + C instead.', 'error')
    }
  }

  const changeEditorTheme = (event) => {
    const next = event.target.value
    setEditorTheme(next)
    localStorage.setItem(editorThemeKey, next)
  }

  const toggleLigatures = () =>
    setFontLigatures((enabled) => {
      localStorage.setItem(editorLigaturesKey, enabled ? '0' : '1')
      return !enabled
    })

  const formatCode = async () => {
    if (formatting || busyRef.current || !editorRef.current) return
    setFormatting(true)
    try {
      const action = editorRef.current.getAction('editor.action.formatDocument')
      if (!action) throw new Error('The Python formatter is not available.')
      const model = editorRef.current.getModel()
      const before = model?.getValue()
      await action.run()
      setToast(model && model.getValue() !== before
        ? 'Python code formatted with Ruff.'
        : 'Code is already formatted.', 'success')
    } catch (error) {
      setToast(error instanceof Error
        ? `Could not format Python code: ${error.message}`
        : 'Could not format Python code.', 'error')
    } finally {
      setFormatting(false)
    }
  }

  const [run, setRun] = useState({ running: false, runError: '', result: null })
  const [test, setTest] = useState({ submitting: false, submitError: '', submission: null })
  const [status, setStatus] = useState(task.status)
  // The question panel's tab: the description, or how other learners solved it.
  const [problemView, setProblemView] = useState('description')
  // Failed tries in a row on this question, and the latest one, so a stuck student can ask ChatGPT for help.
  const [stuck, setStuck] = useState({ fails: 0, attempt: null })
  // The code that was accepted. While the code is unchanged, Submit gives way to "Next question".
  // How many times they submitted on this visit. It refreshes the progress in the header and tells "first try" from the rest.
  const [submits, setSubmits] = useState(0)
  // Badges for what they just did, shown with the reward after a correct answer.
  const [badges, setBadges] = useState([])
  const [solvedCode, setSolvedCode] = useState(() => (task.status === 'completed' ? code : null))
  const busyRef = useRef(false)

  const [split, setSplit] = useState(0.34)
  const [consoleSize, setConsoleSize] = useState(0.38)
  const layoutRef = useRef(null)
  const rightRef = useRef(null)

  const busy = run.running || test.submitting
  const verdict = latestVerdict(lastKind, run, test)
  const showVerdict = () => { setPane('output'); setTab(lastKind === 'run' ? 'output' : 'tests') }
  const showNext = status === 'completed' && solvedCode === code
  const submitFailed = Boolean(test.submission) && test.submission.status !== 'Accepted'
  // The editor and its bars stay out of the way on a phone while the output is showing. The Run/Submit bar stays.
  const editorHidden = pane === 'output' ? 'max-lg:hidden' : ''

  const updateCode = (value) => {
    setCode(value)
    localStorage.setItem(draftKey(user.id, task.slug), value)
  }

  const [confirmReset, setConfirmReset] = useState(false)
  const resetCode = () => {
    setCode(task.starterCode)
    localStorage.removeItem(draftKey(user.id, task.slug))
  }

  const handleRun = useCallback(async () => {
    if (busyRef.current) return
    // A C program that reads input needs it before it starts. Ask once; running again with the box still empty goes ahead.
    if (needsInput(code, task.language) && !stdin.trim() && !inputNotice) {
      setTab('input')
      setPane('output')
      setInputNotice('This program reads input. Type the values it needs below (one per line), then press Run again.')
      return
    }
    setInputNotice('')
    setLastKind('run')
    busyRef.current = true
    setTab('output')
    setPane('output')
    setRun({ running: true, runError: '', result: null })
    try {
      const result = await runCode({ code, stdin, language: task.language })
      setRun({ running: false, runError: '', result })
      setStuck((s) => (result.status === 'Success' ? { fails: 0, attempt: null } : { fails: s.fails + 1, attempt: { kind: 'run', run: result } }))
    } catch (err) {
      setRun({ running: false, runError: getErrorMessage(err, 'Could not run your code'), result: null })
    } finally {
      busyRef.current = false
    }
  }, [code, stdin, task.language, inputNotice])

  const handleSubmit = async () => {
    if (busyRef.current) return
    busyRef.current = true
    setTab('tests')
    setPane('output')
    setLastKind('submit')
    setTest({ submitting: true, submitError: '', submission: null })
    setSubmits((n) => n + 1)
    try {
      const submission = await submitSolution({ taskSlug: task.slug, code, assignmentId })
      setTest({ submitting: false, submitError: '', submission })
      setStuck((s) => (submission.status === 'Accepted' ? { fails: 0, attempt: null } : { fails: s.fails + 1, attempt: { kind: 'submit', submission } }))
      if (submission.status === 'Accepted') {
        if (submission.reward) {
          updateGamification({ points: submission.reward.totalPoints, level: submission.reward.level })
          setToast(submission.reward.levelUp
            ? `Level up! You reached level ${submission.reward.level} and earned ${submission.reward.points} points.`
            : `+${submission.reward.points} points. You now have ${submission.reward.totalPoints} points.`, 'success')
        } else if (status !== 'completed') {
          setToast(`Solved “${task.title}”. Your progress has been updated.`, 'success')
        }
        setStatus('completed')
        setSolvedCode(code)
        setBadges(earnedBadges({ fails: stuck.fails, attempt: stuck.attempt, firstSubmit: submits === 0, reward: submission.reward }))
      }
      else setStatus((s) => (s === 'completed' ? s : 'attempted'))
    } catch (err) {
      setTest({ submitting: false, submitError: getErrorMessage(err, 'Could not submit your solution'), submission: null })
    } finally {
      busyRef.current = false
    }
  }

  const fileExtension = task.language === 'javascript' ? 'js' : task.language === 'python' ? 'py' : 'c'

  return (
    <div className="flex flex-col bg-bg lg:h-[calc(100dvh-3.5rem)]">
      {confirmReset && <ConfirmModal title="Reset your code?" message="Your code goes back to the starter code. This cannot be undone." onConfirm={resetCode} onClose={() => setConfirmReset(false)} />}
      <header data-tour="ide-progress" className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b border-line bg-surface px-4 py-2.5">
        <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-2 text-sm text-fg-muted">
          <Link to={topicPath(task.language, task.category)} aria-label="Back to topic" className="rounded-control p-1 transition-colors hover:bg-surface-2 hover:text-fg">
            <Icon d={icons.back} className="size-4" />
          </Link>
          <Link to={task.language === 'c' ? '/tasks' : `/${task.language}`} className="hidden rounded px-1 transition-colors hover:text-fg hover:underline sm:inline">Learn</Link>
          <ChevronRight className="hidden size-3.5 text-fg-subtle sm:block" aria-hidden="true" />
          <Link to={topicPath(task.language, task.category)} className="hidden rounded px-1 capitalize transition-colors hover:text-fg hover:underline sm:inline">{task.category.replaceAll('-', ' ')}</Link>
          <ChevronRight className="hidden size-3.5 text-fg-subtle sm:block" aria-hidden="true" />
          <strong className="truncate font-medium text-fg">{task.title}</strong>
        </nav>
        <QuestionProgress task={task} status={status} refresh={submits} />
      </header>

      <div role="tablist" aria-label="Question view" className="sticky top-14 z-20 flex gap-2 border-b border-line bg-surface px-4 py-2 lg:hidden">
        {[['problem', 'Problem'], ['code', 'Code'], ['output', 'Output']].map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={pane === id}
            onClick={() => setPane(id)}
            className={`h-9 flex-1 rounded-full border text-[13px] font-medium transition-colors ${pane === id ? 'border-fg bg-fg text-bg' : 'border-line bg-surface text-fg-muted hover:border-line-strong hover:text-fg'}`}
          >
            {label}
            {id === 'output' && verdict && <><span className={`ml-1.5 inline-block size-1.5 rounded-full align-middle ${VERDICT_DOT[verdict.tone]}`} aria-hidden="true" /><span className="sr-only"> ({verdict.text})</span></>}
          </button>
        ))}
      </div>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row" ref={layoutRef} style={{ '--left': `${split * 100}%` }}>
        <section data-tour="ide-problem" className={`min-h-70 overflow-auto bg-surface lg:w-(--left) lg:flex-none ${pane === 'code' ? 'max-lg:hidden' : ''}`}>
          <ProblemPanel task={task} status={status} view={problemView} onViewChange={setProblemView} social={social ? (social.tasks?.[task.slug] ?? { solvers: 0, faces: [] }) : null} onAskAi={() => { openChatGpt({ task, code, attempt: stuck.attempt }); setToast('Opening ChatGPT. The message is also copied, in case you need to paste it.', 'success') }} />
          <div className="border-t border-line p-4 lg:hidden">
            <Button type="button" onClick={() => setPane('code')} fullWidth>
              Start coding <Icon d={icons.arrow} className="size-4" />
            </Button>
          </div>
        </section>

        <ResizeHandle
          direction="horizontal"
          containerRef={layoutRef}
          onChange={(r) => setSplit(clamp(r, 0.25, 0.55))}
        />

        <section
          ref={rightRef}
          style={{ '--console': `${consoleSize * 100}%` }}
          className={`flex h-[calc(100dvh-8.5rem)] min-h-[28rem] min-w-0 flex-none flex-col border-t border-line lg:h-auto lg:min-h-0 lg:flex-1 lg:border-t-0 ${pane === 'problem' ? 'max-lg:hidden' : ''}`}
        >
          <div className={`flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface px-3 py-2 ${editorHidden}`}>
            <div className="flex items-center gap-2 rounded-md bg-surface-2 px-2.5 py-1 font-mono text-xs text-fg">
              main.{fileExtension}
            </div>
            <div className="flex flex-wrap items-center gap-1 max-sm:w-full max-sm:flex-nowrap max-sm:overflow-x-auto">
              <div className="flex items-center" role="group" aria-label="Editor font size">
                <ToolButton onClick={() => changeFont(-1)} disabled={fontSize <= 10} label="Decrease font size"><Minus className="size-4" aria-hidden="true" /></ToolButton>
                <span aria-live="polite" className="w-6 text-center font-mono text-xs text-fg-muted tabular-nums">{fontSize}</span>
                <ToolButton onClick={() => changeFont(1)} disabled={fontSize >= 24} label="Increase font size"><Plus className="size-4" aria-hidden="true" /></ToolButton>
              </div>
              {task.language === 'python' && (
                <>
                  <Select
                    label="Editor theme"
                    value={editorTheme}
                    onChange={changeEditorTheme}
                    className="w-36 [&_select]:h-8 [&_select]:text-xs"
                  >
                    <option value="app">App theme</option>
                    <option value="virverse-vscode-dark">VS Code Dark</option>
                    <option value="virverse-one-dark">One Dark</option>
                    <option value="virverse-dracula">Dracula</option>
                  </Select>
                  <ToolButton onClick={toggleLigatures} pressed={fontLigatures} label="Toggle font ligatures">Ligatures</ToolButton>
                  <ToolButton onClick={formatCode} disabled={formatting || busy} busy={formatting} label="Format Python code with Ruff">
                    {formatting ? 'Formatting…' : 'Format'}
                  </ToolButton>
                </>
              )}
              <ToolButton onClick={toggleWrap} pressed={wrap} label="Toggle word wrap"><WrapText className="size-4" aria-hidden="true" /> Wrap</ToolButton>
              <ToolButton onClick={copyCode} label="Copy code">
                {copied ? <Check className="size-4 text-success" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
                {copied ? 'Copied' : 'Copy'}
              </ToolButton>
              <ToolButton onClick={toggleTheme} label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}>
                <Icon d={theme === 'dark' ? icons.sun : icons.moon} className="size-4" />
              </ToolButton>
              <ToolButton onClick={() => setConfirmReset(true)} label="Reset to starter code"><RotateCcw className="size-4" aria-hidden="true" /> Reset</ToolButton>
            </div>
          </div>

          <div data-tour="ide-editor" className={`min-h-40 flex-1 [&>*]:h-full ${editorHidden}`}>
            <CodeEditor
              value={code}
              onChange={updateCode}
              theme={theme}
              onRun={handleRun}
              language={task.language === 'c' ? 'c' : task.language}
              fontSize={fontSize}
              fontLigatures={task.language === 'python' && fontLigatures}
              editorTheme={task.language === 'python' ? editorTheme : 'app'}
              onCursorPosition={task.language === 'python' ? setCursorPosition : undefined}
              onEditorMount={task.language === 'python' ? (editor) => { editorRef.current = editor } : undefined}
              wordWrap={wrap}
            />
          </div>

          {task.language === 'python' && (
            <div className={`flex gap-4 border-t border-line bg-surface px-3 py-1 font-mono text-xs text-fg-muted ${editorHidden}`} role="status" aria-label="Python editor status">
              <span>Ln {cursorPosition.line}, Col {cursorPosition.column}</span>
              <span>Spaces: 4</span>
              <span>Python 3</span>
            </div>
          )}

          <div data-tour="ide-actions" className="flex flex-wrap items-center justify-between gap-3 border-y border-line bg-surface px-3 py-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {/* Once solved, Next question is the main action and Run steps back to a quiet text button. */}
              <Button type="button" variant={showNext ? 'ghost' : 'secondary'} onClick={handleRun} loading={run.running} disabled={busy} fullWidth={false} className={showNext ? 'px-3' : ''}>
                {!run.running && <Play className="size-3.5 fill-current" aria-hidden="true" />}
                {run.running ? 'Running…' : 'Run code'}
              </Button>
              {showNext ? (
                <NextStep task={task} nextSlug={task.nextSlug} />
              ) : (
                <Button type="button" variant="primary" onClick={handleSubmit} loading={test.submitting} disabled={busy} fullWidth={false}>
                  {test.submitting ? 'Checking…' : <>Submit{status !== 'completed' && <span className="ml-0.5 rounded-full bg-cta-fg/10 px-1.5 font-mono text-[11px] tabular-nums">+{({ Easy: 10, Medium: 20, Hard: 30 })[task.difficulty] ?? 10}</span>}</>}
                </Button>
              )}
            </div>
            <div aria-live="polite" className="min-w-0 max-sm:w-full">
              {verdict
                ? <VerdictChip verdict={verdict} onClick={showVerdict} />
                : <span className="text-xs text-fg-subtle max-lg:hidden">{isMac ? '⌘' : 'Ctrl'} + Enter to run</span>}
            </div>
          </div>

          <ResizeHandle
            direction="vertical"
            containerRef={rightRef}
            onChange={(r) => setConsoleSize(clamp(r, 0.15, 0.7))}
          />

          {/* On a phone the console takes the whole Output pane and is hidden while coding. */}
          <div data-tour="ide-console" className={`min-h-30 flex-none basis-(--console) [&>div]:h-full [&>div]:min-h-0 ${pane === 'code' ? 'max-lg:hidden' : 'max-lg:flex-1'}`}>
            <ConsolePanel tab={tab} setTab={setTab} stdin={stdin} setStdin={(value) => { setStdin(value); setInputNotice('') }} run={run} test={test} inputNotice={inputNotice} help={<>
              {tab === 'tests' && submitFailed && <HintNudge hint={task.hint} open={hintShown} onOpen={() => setHintShown(true)} />}
              <StuckHelp task={task} code={code} attempt={stuck.attempt} fails={stuck.fails} />
            </>} rewardCard={test.submission?.status === 'Accepted' ? <RewardCard submission={test.submission} badges={badges} others={Math.max(0, (social?.tasks?.[task.slug]?.solvers ?? 0) - (task.status === 'completed' ? 1 : 0))} onSolutions={() => { setProblemView('solutions'); setPane('problem') }} /> : null} />
          </div>
        </section>
      </div>
    </div>
  )
}

function ToolButton({ children, label, pressed, busy, className = '', ...props }) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={pressed}
      aria-busy={busy}
      className={`inline-flex h-8 items-center gap-1.5 rounded-control px-2 text-xs font-medium transition-colors hover:bg-surface-2 hover:text-fg disabled:cursor-not-allowed disabled:opacity-40 ${
        pressed ? 'bg-accent-soft text-accent-text' : 'text-fg-muted'
      } ${className}`}
      {...props}
    >
      {children}
    </button>
  )
}

export default function TaskDetail({ language = 'c' }) {
  const { slug } = useParams()
  const [searchParams] = useSearchParams()
  const assignmentId = searchParams.get('assignmentId')
  const { data: task, loading, error } = useAsync(() => fetchTask(slug), slug)

  if (loading) return <EditorSkeleton label="Loading task…" />
  if (error) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <ErrorBlock message={error} />
        <Link to={language === 'c' ? '/tasks' : `/${language}`} className="text-[13px] font-medium text-fg underline-offset-2 hover:underline">
          ← Back to tasks
        </Link>
      </div>
    )
  }

  // Cancel the layout's page padding so the IDE can use the full content area.
  return (
    <div className="-m-4 sm:-m-6 lg:-m-8">
      <Workspace key={`${task.slug}:${assignmentId ?? 'practice'}`} task={task} assignmentId={assignmentId} />
    </div>
  )
}

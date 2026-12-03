import { useEffect, useRef, useState } from 'react'
import { Check, CircleCheck, CircleX, Clock, Copy, Info, Keyboard, Lightbulb, Play, SquareTerminal, Trash2, TriangleAlert } from 'lucide-react'
import Spinner from '../Spinner'
import { getHint } from '../../utils/diagnostics'
import { explainCompilerOutput } from '../../utils/friendlyErrors'
import Confetti from '../Confetti'

const tabs = [
  { id: 'input', label: 'Input' },
  { id: 'output', label: 'Output' },
  { id: 'tests', label: 'Test Results' },
]

function CopyText({ text }) {
  const [copied, setCopied] = useState(false)
  if (!text) return null
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 1200)
    } catch { /* the text can still be selected by hand */ }
  }
  return (
    <button type="button" onClick={copy} aria-label={copied ? 'Copied' : 'Copy'} className="grid size-6 place-items-center rounded-md text-fg-subtle opacity-0 transition-opacity group-hover:opacity-100 hover:bg-surface-2 hover:text-fg focus-visible:opacity-100">
      {copied ? <Check className="size-3.5 text-success" aria-hidden="true" /> : <Copy className="size-3.5" aria-hidden="true" />}
    </button>
  )
}

/** Program text in a terminal-style box: a small label bar, then the text. Empty text shows as a muted note. */
function Pre({ label, children, tone = 'text-fg', empty = 'Nothing printed' }) {
  const text = typeof children === 'string' ? children : ''
  return (
    <div className="group overflow-hidden rounded-xl border border-line bg-bg">
      {label && (
        <div className="flex h-8 items-center justify-between border-b border-line px-3">
          <span className="text-[11.5px] font-medium text-fg-subtle">{label}</span>
          <CopyText text={text} />
        </div>
      )}
      {children
        ? <pre className={`max-h-64 overflow-auto p-3 font-mono text-[13px] leading-relaxed whitespace-pre-wrap ${tone}`}>{children}</pre>
        : <p className="p-3 text-[13px] text-fg-subtle italic">{empty}</p>}
    </div>
  )
}

const STATUS_ICON = { good: CircleCheck, bad: CircleX, warn: TriangleAlert }
const toneOf = (label) => (['Success', 'Accepted', 'Passed'].includes(label) ? 'good' : ['Time Limit Exceeded', 'Output Limit Exceeded', 'Memory Limit Exceeded'].includes(label) ? 'warn' : 'bad')
const TONE_TEXT = { good: 'text-success', bad: 'text-danger', warn: 'text-warn' }

/** The result as a headline: icon, status in its colour, and small facts beside it. */
function StatusLine({ label, children }) {
  const tone = toneOf(label)
  const StatusIcon = STATUS_ICON[tone]
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <p className={`flex items-center gap-2 text-[15px] font-semibold tracking-tight ${TONE_TEXT[tone]}`}>
        <StatusIcon className="size-[18px]" aria-hidden="true" />
        {label === 'Success' ? 'Ran successfully' : label}
      </p>
      {children}
    </div>
  )
}

const Fact = ({ icon: FactIcon, children }) => (
  <span className="inline-flex items-center gap-1 rounded-full bg-inset px-2 py-0.5 font-mono text-[11.5px] text-fg-muted tabular-nums">
    {FactIcon && <FactIcon className="size-3" aria-hidden="true" />}{children}
  </span>
)

/** A friendly empty state for a tab with nothing in it yet. */
function Empty({ icon: EmptyIcon, title, text }) {
  return (
    <div className="grid h-full min-h-32 place-items-center text-center">
      <div>
        <span className="mx-auto grid size-10 place-items-center rounded-xl bg-inset text-fg-subtle"><EmptyIcon className="size-5" aria-hidden="true" /></span>
        <p className="mt-3 text-[13.5px] font-medium text-fg">{title}</p>
        <p className="mt-0.5 text-[12.5px] text-fg-subtle">{text}</p>
      </div>
    </div>
  )
}

function Busy({ children }) {
  return (
    <div className="grid h-full min-h-32 place-items-center text-center">
      <div>
        <Spinner className="mx-auto size-5 text-fg-muted" />
        <p className="mt-3 text-[13px] text-fg-muted">{children}</p>
        <SlowHint />
      </div>
    </div>
  )
}

// `code` in the explanation text is drawn as code.
function Rich({ text }) {
  return text.split(/(`[^`]+`)/g).map((part, i) => (part.startsWith('`') ? <code key={i} className="rounded bg-inset px-1 py-px font-mono text-[13px] text-fg">{part.slice(1, -1)}</code> : part))
}

/** The compiler's message in plain English, above the technical text. Nothing is shown when no rule fits. */
function Explained({ output, title = 'What this means' }) {
  const items = explainCompilerOutput(output)
  if (!items.length) return null
  return (
    <div className="space-y-2.5 rounded-control border border-line bg-surface p-3" role="note">
      <p className="flex items-center gap-2 text-xs font-medium text-fg-muted"><Lightbulb className="size-3.5" aria-hidden="true" /> {title}{items.length > 1 ? ' (start with the first one)' : ''}</p>
      <ul className="space-y-2">
        {items.map((item, i) => (
          <li key={i} className="flex items-start gap-2.5 text-sm text-fg">
            {item.line != null && <span className="mt-px shrink-0 rounded-full border border-line bg-inset px-2 py-px font-mono text-[11px] text-fg-muted">Line {item.line}</span>}
            <span className="min-w-0"><Rich text={item.text} /></span>
          </li>
        ))}
      </ul>
    </div>
  )
}
const explainable = (output) => explainCompilerOutput(output).length > 0

function Hint({ children }) {
  if (!children) return null
  return (
    <p className="flex items-start gap-2 rounded-control bg-accent-soft px-3 py-2 text-sm text-accent-text">
      <Lightbulb className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      {children}
    </p>
  )
}

// After a few seconds, explains the wait so a slow run doesn't look frozen.
function SlowHint() {
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 8000)
    return () => clearTimeout(timer)
  }, [])
  return slow ? <p className="mt-2 text-xs text-fg-subtle">Taking longer than usual. An infinite loop can cause this; runs stop after a minute.</p> : null
}

function OutputTab({ running, runError, result, help }) {
  if (running) return <Busy>Compiling and running…</Busy>
  if (runError) return <p role="alert" className="flex items-center gap-2 text-sm text-danger"><CircleX className="size-4" aria-hidden="true" />{runError}</p>
  if (!result) return <Empty icon={Play} title="Run your code" text="What your program prints shows up here." />

  const failed = result.status !== 'Success'
  return (
    <div className="space-y-3">
      <StatusLine label={result.status}>
        {result.timeMs != null && <Fact icon={Clock}>{result.timeMs} ms</Fact>}
        {result.exitCode != null && result.exitCode !== 0 && <Fact>exit {result.exitCode}</Fact>}
      </StatusLine>
      {help}
      {result.status === 'Compilation Error' && <Explained output={result.compileOutput} />}
      {result.status === 'Success' && result.compileOutput && <Explained output={result.compileOutput} title="Heads up" />}
      {failed && !(result.status === 'Compilation Error' && explainable(result.compileOutput)) && <Hint>{getHint(result)}</Hint>}
      {result.compileOutput && (
        <Pre label={result.status === 'Compilation Error' ? 'Compiler errors' : 'Compiler warnings'} tone={result.status === 'Compilation Error' ? 'text-danger' : 'text-warn'}>
          {result.compileOutput}
        </Pre>
      )}
      {result.status !== 'Compilation Error' && <Pre label="Output">{result.stdout}</Pre>}
      {result.stderr && <Pre label="Error output" tone="text-danger">{result.stderr}</Pre>}
    </div>
  )
}

function TestsTab({ submitting, submitError, submission, rewardCard, help }) {
  if (submitting) return <Busy>Checking your code against every test case…</Busy>
  if (submitError) return <p role="alert" className="flex items-center gap-2 text-sm text-danger"><CircleX className="size-4" aria-hidden="true" />{submitError}</p>
  if (!submission) return <Empty icon={CircleCheck} title="Submit to check your answer" text="Your code runs against every test case, including hidden ones." />

  const accepted = submission.status === 'Accepted'
  return (
    <div className="anim-fade-up relative space-y-3">
      {accepted && <Confetti />}
      {/* When it is accepted the reward card is the headline, so the verdict is not repeated above it. */}
      {!accepted && (
        <StatusLine label={submission.status}>
          {submission.status !== 'Compilation Error' && (
            <span className="text-[13px] text-fg-muted tabular-nums"><span className="font-semibold text-fg">{submission.passedCount}</span>/{submission.totalCount} passed</span>
          )}
        </StatusLine>
      )}
      {submission.status !== 'Accepted' && help}
      {submission.status === 'Accepted' && (rewardCard ?? (
        <p className="anim-pop flex items-center gap-2 rounded-control bg-success-soft px-3 py-2 text-sm text-success"><CircleCheck className="size-4 shrink-0" aria-hidden="true" /> All test cases passed. Task completed.</p>
      ))}
      {submission.status === 'Compilation Error' && <Explained output={submission.compileOutput} />}
      {submission.status !== 'Accepted' && !(submission.status === 'Compilation Error' && explainable(submission.compileOutput)) && <Hint>{getHint({ status: submission.status, compileOutput: submission.compileOutput })}</Hint>}
      {submission.compileOutput && (
        <Pre
          label={submission.status === 'Compilation Error' ? 'Compiler errors' : 'Compiler warnings'}
          tone={submission.status === 'Compilation Error' ? 'text-danger' : 'text-warn'}
        >
          {submission.compileOutput}
        </Pre>
      )}

      {accepted ? <PassedTests results={submission.results} /> : <TestList results={submission.results} />}
    </div>
  )
}

/** Every case passed: one compact row of ticks, with the full list a click away. */
function PassedTests({ results }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="rounded-control border border-line bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5">
        <ul className="flex flex-wrap gap-1.5" aria-label="Test cases">
          {results.map((r) => (
            <li key={r.index} className="inline-flex items-center gap-1 rounded-full bg-success-soft px-2 py-0.5 text-xs font-medium text-success">
              <Check className="size-3" strokeWidth={3} aria-hidden="true" />
              Case {r.index}{r.hidden && <span className="font-normal opacity-70"> · hidden</span>}
            </li>
          ))}
        </ul>
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="text-xs font-medium text-fg-muted hover:text-fg">
          {open ? 'Hide details' : 'Show details'}
        </button>
      </div>
      {open && <div className="border-t border-line p-2"><TestList results={results} /></div>}
    </div>
  )
}

/** Case chips with a tick or cross; the details of the chosen case below. The first failing case opens first. */
function TestList({ results }) {
  const firstFail = results.findIndex((r) => !r.passed)
  const [chosen, setChosen] = useState(firstFail === -1 ? 0 : firstFail)
  const r = results[Math.min(chosen, results.length - 1)]
  if (!r) return null
  return (
    <div className="space-y-3">
      <div role="tablist" aria-label="Test cases" className="flex flex-wrap gap-1.5">
        {results.map((c, i) => (
          <button
            key={c.index}
            type="button"
            role="tab"
            aria-selected={i === chosen}
            onClick={() => setChosen(i)}
            className={`inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-[12px] font-medium transition-colors ${i === chosen ? 'bg-surface-2 text-fg shadow-[0_0_0_1px_var(--line-strong)]' : 'text-fg-muted hover:bg-surface-2 hover:text-fg'}`}
          >
            <span className={`size-1.5 rounded-full ${c.passed ? 'bg-success' : 'bg-danger'}`} aria-hidden="true" />
            Case {c.index}{c.hidden && <span className="font-normal text-fg-subtle"> · hidden</span>}
            <span className="sr-only">{c.passed ? ' passed' : ` ${c.status}`}</span>
          </button>
        ))}
      </div>
      {r.hidden ? (
        <p className="rounded-xl border border-line bg-bg px-3 py-3 text-[13px] text-fg-muted">
          {r.passed ? 'This hidden case passed.' : `This hidden case failed (${r.status}). Its input stays secret, so check edge cases like 0, negative numbers or the largest values.`}
        </p>
      ) : (
        <div className="space-y-2.5">
          <Pre label="Input" empty="No input">{r.input}</Pre>
          <div className="grid gap-2.5 sm:grid-cols-2">
            <Pre label="Expected output">{r.expectedOutput}</Pre>
            <Pre label={r.passed ? 'Your output ✓' : 'Your output ✗'} tone={r.passed ? 'text-success' : 'text-danger'}>{r.actualOutput}</Pre>
          </div>
          {r.stderr && <Pre label="Error output" tone="text-danger">{r.stderr}</Pre>}
        </div>
      )}
    </div>
  )
}

function TerminalTab({ run, events, sendInput }) {
  const [input, setInput] = useState('')
  const transcriptRef = useRef(null)

  useEffect(() => {
    transcriptRef.current?.scrollTo({ top: transcriptRef.current.scrollHeight, behavior: 'smooth' })
  }, [events])

  const submitInput = (event) => {
    event.preventDefault()
    if (!input.trim() && input.length === 0) return
    if (sendInput(input)) setInput('')
  }

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden bg-bg">
      <div ref={transcriptRef} role="log" aria-live="polite" className="min-h-0 flex-1 overflow-auto p-4 font-mono text-sm leading-6">
        {run.result?.status === 'Compilation Error' && run.result.compileOutput && (
          <div className="mb-3 space-y-3 font-sans">
            <Explained output={run.result.compileOutput} />
            <pre className="whitespace-pre-wrap font-mono text-danger">{run.result.compileOutput}</pre>
          </div>
        )}
        {events?.map((item, index) => (
          <span key={index} className={item.stream === 'stderr' ? 'whitespace-pre-wrap text-danger' : item.stream === 'stdin' ? 'whitespace-pre-wrap text-fg-subtle' : 'whitespace-pre-wrap text-fg'}>
            {item.data}
          </span>
        ))}
        {!events?.length && !run.runError && (
          <p className="text-fg-muted">
            {run.running ? 'Your program is starting…' : 'Press Run. Your program’s output appears here, and when it asks for a value (scanf), type it in the box below and press Enter.'}
          </p>
        )}
        {run.runError && <p role="alert" className="mt-2 whitespace-pre-wrap text-danger">{run.runError}</p>}
        {!run.running && run.result && (
          <p className={`mt-3 text-xs ${run.result.status === 'Success' ? 'text-success' : 'text-warn'}`}>
            Process finished · {run.result.status}
            {run.result.timeMs != null ? ` · ${run.result.timeMs} ms` : ''}
          </p>
        )}
      </div>
      <form onSubmit={submitInput} className="flex items-center gap-2 border-t border-line bg-surface p-3">
        <span aria-hidden="true" className="font-mono text-accent-text">&gt;</span>
        <input
          value={input}
          onChange={(event) => setInput(event.target.value)}
          disabled={!run.running || !run.ready}
          aria-label="Program input"
          placeholder={run.running ? (run.ready ? 'Type a value and press Enter' : 'Compiling…') : 'Run your program to type input here'}
          className="min-w-0 flex-1 bg-transparent font-mono text-sm text-fg outline-none placeholder:text-fg-subtle disabled:cursor-not-allowed"
        />
        <button
          type="submit"
          disabled={!run.running || !run.ready || !input.length}
          className="rounded-control bg-accent px-3 py-1.5 text-xs font-medium text-accent-fg transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40"
        >
          Send
        </button>
      </form>
    </div>
  )
}

export default function ConsolePanel({
  tab, setTab, stdin, setStdin, run, test, showTests = true, interactive = false, sendInput, onClear, clearDisabled = false, inputNotice = '', help = null, rewardCard = null,
}) {
  const stdinRef = useRef(null)
  // When a run was held back because the program reads input, put the cursor in the box.
  useEffect(() => {
    if (inputNotice && tab === 'input') stdinRef.current?.focus()
  }, [inputNotice, tab])
  // A new result starts at the top, so the verdict is the first thing seen.
  const bodyRef = useRef(null)
  useEffect(() => { bodyRef.current?.scrollTo({ top: 0 }) }, [run.result, test?.submission, tab])
  const visibleTabs = interactive
    ? [{ id: 'terminal', label: 'Terminal', icon: SquareTerminal }, { id: 'input', label: 'Input', icon: Keyboard }, { id: 'output', label: 'Run details', icon: Info }]
    : showTests ? tabs : tabs.filter((t) => t.id !== 'tests')
  // Small signals on the tabs: how many input lines are waiting, and how the last run ended.
  const inputCount = stdin ? stdin.split('\n').filter((line) => line.trim()).length : 0
  const runTone = run.running ? null : run.runError || (run.result && run.result.status !== 'Success') ? 'bg-danger' : run.result ? 'bg-success' : null
  const sub = test?.submission
  const testBadge = sub && !test.submitting && sub.status !== 'Compilation Error' ? `${sub.passedCount}/${sub.totalCount}` : null
  const testTone = sub && !test.submitting ? (sub.status === 'Accepted' ? 'bg-success-soft text-success' : 'bg-danger-soft text-danger') : ''
  return (
    <div className="flex h-full flex-col bg-surface">
      <div role="tablist" className="flex shrink-0 items-center gap-2 border-b border-line px-2 py-1.5">
        <div className="flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto [scrollbar-width:none]">
          {visibleTabs.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-3 text-[13px] font-medium transition-colors ${
                tab === t.id ? 'bg-surface-2 text-fg shadow-[0_0_0_1px_var(--line)]' : 'text-fg-muted hover:bg-surface-2 hover:text-fg'
              }`}
            >
              {t.icon && <t.icon className={`size-3.5 ${tab === t.id ? 'text-fg' : 'text-fg-subtle'}`} aria-hidden="true" />}
              {t.label}
              {t.id === 'input' && inputCount > 0 && (
                <span className="rounded-full bg-surface-2 px-1.5 font-mono text-[11px] text-fg-muted tabular-nums" aria-label={`${inputCount} ${inputCount === 1 ? 'value' : 'values'} ready`}>{inputCount}</span>
              )}
              {t.id === 'output' && runTone && <span className={`size-1.5 rounded-full ${runTone}`} aria-hidden="true" />}
              {t.id === 'output' && run.running && <Spinner className="size-3" />}
              {t.id === 'tests' && test?.submitting && <Spinner className="size-3" />}
              {t.id === 'tests' && testBadge && <span className={`rounded-full px-1.5 font-mono text-[11px] tabular-nums ${testTone}`}>{testBadge}</span>}
            </button>
          ))}
        </div>
        {interactive && onClear && (
          <button
            type="button"
            onClick={onClear}
            disabled={clearDisabled}
            title="Clear the output"
            className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md px-2 text-xs font-medium text-fg-subtle transition-colors hover:bg-surface hover:text-fg disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Trash2 className="size-3.5" aria-hidden="true" />
            <span className="max-sm:sr-only">Clear</span>
          </button>
        )}
      </div>
      <div ref={bodyRef} className={`min-h-0 flex-1 overflow-auto ${tab === 'terminal' ? '' : 'p-3 sm:p-4'}`}>
        {interactive && tab === 'terminal' && <TerminalTab run={run} events={run.events} sendInput={sendInput} />}
        {tab === 'input' && (
          <div className="flex h-full flex-col">
            {inputNotice && (
              <p role="status" className="mb-3 flex items-start gap-2 rounded-md border border-warn/40 bg-warn-soft px-3 py-2 text-[13px] text-warn">
                <Keyboard className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                {inputNotice}
              </p>
            )}
            <div className="mb-2 flex items-center justify-between gap-3">
              <label htmlFor="stdin" className="text-[12.5px] text-fg-subtle">
                {interactive
                  ? 'Values your program reads (scanf, getchar, …), one per line. They are typed in for you when it asks.'
                  : 'Input your program reads when you press Run. One value per line.'}
              </label>
              {stdin && (
                <button type="button" onClick={() => setStdin('')} className="inline-flex h-7 shrink-0 items-center gap-1 rounded-md px-2 text-[12px] font-medium text-fg-subtle transition-colors hover:bg-surface-2 hover:text-fg">
                  <Trash2 className="size-3.5" aria-hidden="true" /> Clear
                </button>
              )}
            </div>
            <textarea
              id="stdin"
              ref={stdinRef}
              value={stdin}
              onChange={(e) => setStdin(e.target.value)}
              placeholder={interactive ? "e.g.\n5\n10" : "e.g. 5"}
              spellCheck={false}
              className="min-h-24 w-full flex-1 resize-none rounded-xl border border-line bg-bg p-3 font-mono text-[13px] leading-relaxed text-fg outline-none transition-colors placeholder:text-fg-subtle hover:border-line-strong focus:border-line-strong"
            />
          </div>
        )}
        {tab === 'output' && <OutputTab {...run} help={help} />}
        {tab === 'tests' && showTests && <TestsTab {...test} rewardCard={rewardCard} help={help} />}
      </div>
    </div>
  )
}

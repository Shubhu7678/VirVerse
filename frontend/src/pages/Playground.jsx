import { useRef, useState } from 'react'
import ConfirmModal from '../components/ConfirmModal'
import { useAuth } from '../context/AuthContext'
import { useNavigate } from 'react-router-dom'
import useInteractiveRun from '../hooks/useInteractiveRun'
import { useTheme } from '../context/ThemeContext'
import { BookOpen, Check, ChevronDown, Copy, Download, Play, RotateCcw, Square } from 'lucide-react'
import Dropdown, { DropdownItem } from '../components/ui/Dropdown'
import { runCode } from '../api/execute'
import { inputLines } from '../utils/inputDetection'
import { getErrorMessage } from '../api/client'
import Spinner from '../components/Spinner'
import CodeEditor from '../components/ide/CodeEditor'
import ConsolePanel from '../components/ide/ConsolePanel'
import ResizeHandle from '../components/ide/ResizeHandle'
import { PLAYGROUND_EXAMPLES } from '../data/playgroundExamples'
import './playground.css'

const LANGUAGES = [
  { id: 'c', label: 'C', path: '/playground', runtime: 'C11 · GCC', extension: 'c', mime: 'text/x-csrc' },
  { id: 'javascript', label: 'JavaScript', path: '/javascript/playground', runtime: 'Node.js', extension: 'js', mime: 'text/javascript' },
  { id: 'python', label: 'Python', path: '/python/playground', runtime: 'Python 3', extension: 'py', mime: 'text/x-python' },
]

const codeKey = (userId, language) => `virvese:playground:${userId}:${language}:code`
const examplesOf = (language) => PLAYGROUND_EXAMPLES[language] ?? PLAYGROUND_EXAMPLES.c
const defaultCode = (language) => examplesOf(language)[0].code
const loadCode = (userId, language) => localStorage.getItem(codeKey(userId, language)) ?? defaultCode(language)

const clamp = (n, min, max) => Math.min(Math.max(n, min), max)
const isMac = typeof navigator !== 'undefined' && /Mac/i.test(navigator.platform)

/** One short line about the last run, shown next to the Run button. */
function runSummary(run, isScript) {
  if (run.running) return isScript ? { tone: 'busy', text: 'Running…' } : { tone: 'busy', text: run.ready ? 'Running' : 'Compiling…' }
  if (run.runError) return { tone: 'bad', text: 'Could not run' }
  if (!run.result) return null
  const time = run.result.timeMs != null ? ` · ${run.result.timeMs} ms` : ''
  if (run.result.status === 'Success') return { tone: 'good', text: `Finished${time}` }
  return { tone: 'bad', text: run.result.status }
}

export default function Playground({ language = 'c' }) {
  const navigate = useNavigate()
  const { user } = useAuth()
  const lang = LANGUAGES.find((l) => l.id === language) ?? LANGUAGES[0]
  const examples = examplesOf(language)
  const [code, setCode] = useState(() => loadCode(user.id, language))
  const [stdin, setStdin] = useState('')
  const [inputNotice, setInputNotice] = useState('')
  const [tab, setTab] = useState(language === 'c' ? 'terminal' : 'input')
  // On a phone the code and the output take turns on screen; Run switches to the output.
  const [pane, setPane] = useState('code')
  const { theme } = useTheme()
  const [copied, setCopied] = useState(false)
  const [cursorPosition, setCursorPosition] = useState({ line: 1, column: 1 })
  const [split, setSplit] = useState(0.58)
  const { run, execute, sendInput, stop, clear } = useInteractiveRun()
  const [scriptRun, setScriptRun] = useState({ running: false, runError: '', result: null })
  // An example waiting for the student to confirm it may replace their code.
  const [pendingExample, setPendingExample] = useState(null)
  const [confirmReset, setConfirmReset] = useState(false)
  const layoutRef = useRef(null)
  const isScript = language !== 'c'
  const currentRun = isScript ? scriptRun : run
  const summary = runSummary(currentRun, isScript)

  const updateCode = (value) => {
    setCode(value)
    localStorage.setItem(codeKey(user.id, language), value)
  }

  const handleRun = async () => {
    setPane('output')
    if (isScript) {
      if (scriptRun.running) return
      setTab('output')
      setScriptRun({ running: true, runError: '', result: null })
      try {
        const result = await runCode({ code, stdin, language })
        setScriptRun({ running: false, runError: '', result })
      } catch (error) {
        setScriptRun({
          running: false,
          runError: getErrorMessage(error, `Could not run your ${lang.label} program.`),
          result: null,
        })
      }
      return
    }
    setInputNotice('')
    setTab('terminal')
    // Values typed in the Input tab beforehand are sent as the program asks; otherwise the student types into the terminal.
    execute({ code, inputs: inputLines(stdin) })
  }

  // Loading an example replaces the code, so ask first unless the code is untouched or is itself an example.
  const chooseExample = (id) => {
    const example = examples.find((e) => e.id === id)
    if (!example || example.code === code) return
    if (examples.some((e) => e.code === code) || !code.trim()) updateCode(example.code)
    else setPendingExample(example)
  }

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      window.alert('Could not copy automatically. Select the code and copy it manually.')
    }
  }

  const downloadCode = () => {
    const url = URL.createObjectURL(new Blob([code], { type: lang.mime }))
    const link = document.createElement('a')
    link.href = url
    link.download = `main.${lang.extension}`
    link.click()
    URL.revokeObjectURL(url)
  }

  const clearOutput = () => {
    if (isScript) {
      setScriptRun({ running: false, runError: '', result: null })
      setTab('input')
      return
    }
    clear()
    setTab('terminal')
  }

  const currentExample = examples.find((e) => e.code === code)?.id ?? ''
  const modKey = isMac ? '⌘' : 'Ctrl'

  return (
    // Cancel the layout's page padding so the playground uses the full content area.
    <div className="playground-page -m-4 sm:-m-6 lg:-m-8">
      {confirmReset && <ConfirmModal title="Reset the playground?" message="Your code goes back to the Hello world program. This cannot be undone." onConfirm={() => updateCode(defaultCode(language))} onClose={() => setConfirmReset(false)} />}
      {pendingExample && <ConfirmModal title={`Open “${pendingExample.title}”?`} message="The example replaces the code in the editor. Copy or download your code first if you want to keep it." confirmLabel="Open example" onConfirm={() => updateCode(pendingExample.code)} onClose={() => setPendingExample(null)} />}

      <div className="flex flex-col lg:h-[calc(100dvh-3.5rem)]">
        <header className="playground-header flex shrink-0 flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-3 sm:px-5">
          <div className="flex min-w-0 flex-wrap items-center gap-x-5 gap-y-3">
            <div className="min-w-0">
              <h1 className="playground-title">Playground</h1>
              <p className="playground-subtitle">Write any code and run it. Nothing is graded.</p>
            </div>
            <nav aria-label="Playground language" className="playground-segment">
              {LANGUAGES.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  aria-current={l.id === language ? 'page' : undefined}
                  onClick={() => l.id !== language && navigate(l.path)}
                >
                  {l.label}
                </button>
              ))}
            </nav>
          </div>
          <div className="playground-tools">
            <Dropdown
              trigger={({ open, props }) => (
                <button {...props} className="playground-tool">
                  <BookOpen className="size-4" aria-hidden="true" />
                  Examples
                  <ChevronDown className={`size-3.5 text-fg-subtle transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
                </button>
              )}
            >
              {({ close }) => (
                <>
                  <p className="px-3 pt-2 pb-1.5 text-xs text-fg-subtle">Open a {lang.label} example</p>
                  {examples.map((e) => (
                    <DropdownItem key={e.id} onClick={() => { close(); chooseExample(e.id) }} className="min-w-64 justify-between">
                      <span>{e.title}</span>
                      {e.id === currentExample && <Check className="size-4 text-fg-muted" aria-label="open now" />}
                    </DropdownItem>
                  ))}
                </>
              )}
            </Dropdown>
            <span className="playground-divider" aria-hidden="true" />
            <button type="button" onClick={copyCode} className="playground-tool" title="Copy code">
              {copied ? <Check className="size-4 text-success" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
              <span className="max-md:sr-only">{copied ? 'Copied' : 'Copy'}</span>
            </button>
            <button type="button" onClick={downloadCode} className="playground-tool" title={`Download main.${lang.extension}`}>
              <Download className="size-4" aria-hidden="true" />
              <span className="max-md:sr-only">Download</span>
            </button>
            <button type="button" onClick={() => setConfirmReset(true)} className="playground-tool" title="Reset to Hello world">
              <RotateCcw className="size-4" aria-hidden="true" />
              <span className="max-md:sr-only">Reset</span>
            </button>
          </div>
        </header>

        <div role="tablist" aria-label="Playground view" className="sticky top-14 z-20 flex gap-2 border-b border-line bg-surface px-4 py-2 lg:hidden">
          {[['code', 'Code'], ['output', 'Output']].map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={pane === id}
              onClick={() => setPane(id)}
              className={`h-9 flex-1 rounded-full border text-[13px] font-medium transition-colors ${pane === id ? 'border-fg bg-fg text-bg' : 'border-line bg-surface text-fg-muted hover:border-line-strong hover:text-fg'}`}
            >
              {label}
              {id === 'output' && summary && <><span className={`playground-dot playground-dot-${summary.tone} ml-1.5 align-middle`} aria-hidden="true" /><span className="sr-only"> ({summary.text})</span></>}
            </button>
          ))}
        </div>

        <div ref={layoutRef} style={{ '--editor': `${split * 100}%` }} className="playground-layout flex min-h-0 flex-1 flex-col p-3 lg:flex-row sm:p-4">
          <section aria-label="Code editor" className={`playground-editor-card flex h-[calc(100dvh-12rem)] min-h-[22rem] flex-col overflow-hidden lg:h-auto lg:min-h-0 lg:w-(--editor) lg:flex-none ${pane === 'output' ? 'max-lg:hidden' : ''}`}>
            <div className="playground-editor-bar flex shrink-0 items-center justify-between gap-3 px-3">
              <div className="flex min-w-0 items-center gap-2">
                <span className="playground-file-tab">main.{lang.extension}</span>
                <span className="playground-chip max-sm:hidden">{lang.runtime}</span>
              </div>
              <div className="flex items-center gap-2">
                {summary && (
                  <span aria-live="polite" className={`playground-summary playground-summary-${summary.tone} max-lg:hidden`}>
                    <span className={`playground-dot playground-dot-${summary.tone}`} aria-hidden="true" />
                    {summary.text}
                  </span>
                )}
                {!isScript && run.running && (
                  <button type="button" onClick={stop} className="playground-stop-button">
                    <Square className="size-3 fill-current" aria-hidden="true" /> Stop
                  </button>
                )}
                <button type="button" onClick={handleRun} disabled={currentRun.running} className="playground-run-button">
                  {currentRun.running ? <Spinner className="size-3.5" /> : <Play className="size-3.5 fill-current" aria-hidden="true" />}
                  {currentRun.running ? 'Running…' : 'Run'}
                  {!currentRun.running && <kbd className="max-sm:hidden">{modKey} ↵</kbd>}
                </button>
              </div>
            </div>
            <div className="playground-editor-host min-h-0 flex-1">
              <CodeEditor
                value={code}
                onChange={updateCode}
                theme={theme}
                onRun={handleRun}
                onCursorPosition={setCursorPosition}
                language={language}
              />
            </div>
            <div className="playground-editor-status">
              <span>Ln {cursorPosition.line}, Col {cursorPosition.column}</span>
              <span>Your code is saved on this device</span>
            </div>
          </section>

          <ResizeHandle
            direction="horizontal"
            containerRef={layoutRef}
            onChange={(r) => setSplit(clamp(r, 0.35, 0.75))}
          />

          <section aria-label="Output" className={`playground-console flex h-[calc(100dvh-12rem)] min-h-[22rem] flex-col lg:h-auto lg:min-h-0 lg:min-w-0 lg:flex-1 ${pane === 'code' ? 'max-lg:hidden' : ''}`}>
            {/* Run stays reachable on a phone while looking at the output. */}
            <div className="flex items-center justify-between gap-2 border-b border-line px-3 py-2 lg:hidden">
              {summary
                ? <span className={`playground-summary playground-summary-${summary.tone}`}><span className={`playground-dot playground-dot-${summary.tone}`} aria-hidden="true" />{summary.text}</span>
                : <span className="text-xs text-fg-subtle">Run your code to see the output here.</span>}
              <div className="flex items-center gap-2">
                {!isScript && run.running && (
                  <button type="button" onClick={stop} className="playground-stop-button">
                    <Square className="size-3 fill-current" aria-hidden="true" /> Stop
                  </button>
                )}
                <button type="button" onClick={handleRun} disabled={currentRun.running} className="playground-run-button">
                  {currentRun.running ? <Spinner className="size-3.5" /> : <Play className="size-3.5 fill-current" aria-hidden="true" />}
                  {currentRun.running ? 'Running…' : 'Run again'}
                </button>
              </div>
            </div>
            <div className="min-h-0 flex-1 [&>div]:h-full">
              <ConsolePanel
                tab={tab}
                setTab={setTab}
                run={currentRun}
                stdin={stdin}
                setStdin={(value) => { setStdin(value); setInputNotice('') }}
                inputNotice={inputNotice}
                showTests={false}
                interactive={!isScript}
                sendInput={isScript ? undefined : sendInput}
                onClear={clearOutput}
                clearDisabled={currentRun.running}
              />
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}

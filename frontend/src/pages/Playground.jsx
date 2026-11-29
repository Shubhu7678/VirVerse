import { useRef, useState } from 'react'
import ConfirmModal from '../components/ConfirmModal'
import { useAuth } from '../context/AuthContext'
import { useNavigate } from 'react-router-dom'
import useInteractiveRun from '../hooks/useInteractiveRun'
import { useTheme } from '../context/ThemeContext'
import { Check, ChevronDown, Copy, Download, Play, RotateCcw, Square } from 'lucide-react'
import { runCode } from '../api/execute'
import { inputLines, needsInput } from '../utils/inputDetection'
import { getErrorMessage } from '../api/client'
import Spinner from '../components/Spinner'
import CodeEditor from '../components/ide/CodeEditor'
import ConsolePanel from '../components/ide/ConsolePanel'
import ResizeHandle from '../components/ide/ResizeHandle'
import './playground.css'

const DEFAULT_C_CODE = `#include <stdio.h>

int main() {
    printf("Hello VirVerse!\\n");
    return 0;
}
`

const DEFAULT_JAVASCRIPT_CODE = `console.log("Hello VirVerse!")
`

const DEFAULT_PYTHON_CODE = `print("Hello VirVerse!")
`

const codeKey = (userId, language) => `virvese:playground:${userId}:${language}:code`
const defaultCode = (language) => language === 'javascript'
  ? DEFAULT_JAVASCRIPT_CODE
  : language === 'python' ? DEFAULT_PYTHON_CODE : DEFAULT_C_CODE
const loadCode = (userId, language) => localStorage.getItem(codeKey(userId, language)) ?? defaultCode(language)

const clamp = (n, min, max) => Math.min(Math.max(n, min), max)
const isMac = typeof navigator !== 'undefined' && /Mac/i.test(navigator.platform)

export default function Playground({ language = 'c' }) {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [code, setCode] = useState(() => loadCode(user.id, language))
  const [stdin, setStdin] = useState('')
  const [inputNotice, setInputNotice] = useState('')
  const [tab, setTab] = useState(language === 'c' ? 'terminal' : 'input')
  const { theme } = useTheme()
  const [copied, setCopied] = useState(false)
  const [cursorPosition, setCursorPosition] = useState({ line: 1, column: 1 })
  const [consoleSize, setConsoleSize] = useState(0.4)
  const { run, execute, sendInput, stop, clear } = useInteractiveRun()
  const [scriptRun, setScriptRun] = useState({ running: false, runError: '', result: null })
  const layoutRef = useRef(null)
  const isJavaScript = language === 'javascript'
  const isScript = language !== 'c'
  const currentRun = isScript ? scriptRun : run

  const updateCode = (value) => {
    setCode(value)
    localStorage.setItem(codeKey(user.id, language), value)
  }

  const handleRun = async () => {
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
          runError: getErrorMessage(error, `Could not run your ${language} program.`),
          result: null,
        })
      }
      return
    }
    // A C program that reads input needs it before it starts. Ask once; running again with the box still empty goes ahead.
    if (needsInput(code, language) && !stdin.trim() && !inputNotice) {
      setTab('input')
      setInputNotice('This program reads input. Type the values it needs below (one per line), then press Run again.')
      return
    }
    setInputNotice('')
    setTab('terminal')
    execute({ code, inputs: inputLines(stdin) })
  }

  const [confirmReset, setConfirmReset] = useState(false)
  const resetCode = () => {
    updateCode(defaultCode(language))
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
    const extension = isJavaScript ? 'js' : language === 'python' ? 'py' : 'c'
    const contentType = isJavaScript ? 'text/javascript' : language === 'python' ? 'text/x-python' : 'text/x-csrc'
    const url = URL.createObjectURL(new Blob([code], { type: contentType }))
    const link = document.createElement('a')
    link.href = url
    link.download = `main.${extension}`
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

  const extension = isJavaScript ? 'js' : language === 'python' ? 'py' : 'c'
  const runtimeLabel = isJavaScript ? 'Node.js' : language === 'python' ? 'Python 3' : 'C11 · GCC'
  const modKey = isMac ? '⌘' : 'Ctrl'

  return (
    // Cancel the layout's page padding so the playground uses the full content area.
    <div className="playground-page -m-4 min-h-[calc(100vh-4rem)] sm:-m-6">
      {confirmReset && <ConfirmModal title="Reset the playground?" message="Your code goes back to the default program. This cannot be undone." onConfirm={resetCode} onClose={() => setConfirmReset(false)} />}
      <div
        ref={layoutRef}
        style={{ '--console': `${consoleSize * 100}%` }}
        className="playground-layout flex flex-col lg:h-[calc(100vh-4rem)]"
      >
        <div className="playground-header flex shrink-0 flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <h1 className="playground-title">{isScript ? `${isJavaScript ? 'JavaScript' : 'Python'} playground` : 'C playground'}</h1>
            <span className="playground-chip">{runtimeLabel}</span>
          </div>
          <div className="playground-tools">
            <div className="relative">
              <select
                aria-label="Playground language"
                value={language}
                onChange={(event) => navigate(event.target.value === 'c' ? '/playground' : `/${event.target.value}/playground`)}
                className="playground-select"
              >
                <option value="c">C</option>
                <option value="javascript">JavaScript</option>
                <option value="python">Python</option>
              </select>
              <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 size-3.5 -translate-y-1/2 text-fg-subtle" aria-hidden="true" />
            </div>
            <button type="button" onClick={copyCode} className="playground-tool-button">
              {copied ? <Check className="size-3.5" aria-hidden="true" /> : <Copy className="size-3.5" aria-hidden="true" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
            <button type="button" onClick={downloadCode} className="playground-tool-button">
              <Download className="size-3.5" aria-hidden="true" />
              .{extension}
            </button>
            <button type="button" onClick={() => setConfirmReset(true)} className="playground-tool-button">
              <RotateCcw className="size-3.5" aria-hidden="true" />
              Reset
            </button>
          </div>
        </div>

        <div className="playground-editor-card mx-3 mt-3 flex h-[420px] min-h-[320px] flex-col overflow-hidden sm:mx-5 lg:h-auto lg:min-h-[200px] lg:flex-1">
          <div className="playground-editor-bar flex shrink-0 items-center justify-between gap-3 px-3">
            <span className="playground-file-tab">main.{extension}</span>
            <div className="flex items-center gap-2">
              {!isScript && run.running && (
                <button type="button" onClick={stop} className="playground-tool-button playground-stop-button">
                  <Square className="size-3 fill-current" aria-hidden="true" /> Stop
                </button>
              )}
              <button type="button" onClick={handleRun} disabled={currentRun.running} className="playground-run-button">
                {currentRun.running ? <Spinner className="size-3.5" /> : <Play className="size-3.5 fill-current" aria-hidden="true" />}
                {currentRun.running ? 'Running…' : 'Run'}
                {!currentRun.running && <kbd>{modKey} ↵</kbd>}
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
            <span>Spaces: 4</span>
            <span>UTF-8</span>
            <span>{runtimeLabel}</span>
          </div>
        </div>

        <ResizeHandle
          direction="vertical"
          containerRef={layoutRef}
          onChange={(r) => setConsoleSize(clamp(r, 0.15, 0.7))}
        />

        <div className="playground-console mx-3 mb-3 h-80 shrink-0 sm:mx-5 lg:h-(--console)">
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
      </div>
    </div>
  )
}

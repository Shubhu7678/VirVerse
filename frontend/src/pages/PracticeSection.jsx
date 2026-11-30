import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, BookOpen, Check, CircleHelp, CornerDownLeft, SkipForward, X } from 'lucide-react'
import { answerPractice, fetchPracticeSection, revealPractice } from '../api/practice'
import { getErrorMessage } from '../api/client'
import { useAuth } from '../context/AuthContext'
import useAsync, { clearAsyncCache } from '../hooks/useAsync'
import { LoadingBlock, ErrorBlock } from '../components/States'
import Confetti from '../components/Confetti'
import Modal from '../components/Modal'
import { buttonClasses } from '../components/buttonStyles'
import { PRACTICE_LANGUAGES, zonePath } from '../utils/practiceLanguages'

const mono = 'font-mono tabular-nums'
const TYPE_LABEL = { mcq: 'Pick one', tf: 'True or false', blank: 'Fill in the blank', output: 'Predict the output' }
const TYPE_HINT = { mcq: 'Tap the answer you think is right.', tf: 'Is the statement true or false?', blank: 'Type the missing word.', output: 'Work it out in your head, then type what appears.' }

function Code({ code, file }) {
  return (
    <div className="overflow-hidden rounded-xl border border-line bg-surface-2">
      <div className="flex items-center gap-1.5 border-b border-line px-3 py-2" aria-hidden="true">
        <span className="size-2 rounded-full bg-line-strong" /><span className="size-2 rounded-full bg-line-strong" /><span className="size-2 rounded-full bg-line-strong" />
        <span className="ml-2 text-[11px] text-fg-subtle">{file}</span>
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-[13px] leading-relaxed text-fg">{code}</pre>
    </div>
  )
}

// 'right' | 'wrong' | 'selected' | 'idle'
const STATE_CLASS = {
  right: 'border-success bg-success-soft text-fg',
  wrong: 'border-danger bg-danger-soft text-fg',
  selected: 'border-fg bg-surface-2 text-fg',
  idle: 'border-line bg-surface text-fg-muted hover:-translate-y-px hover:border-line-strong hover:text-fg',
}

function Choice({ state, locked, onClick, badge, children, className = '' }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={state === 'selected' || state === 'right' || state === 'wrong'}
      disabled={locked}
      onClick={onClick}
      className={`press flex min-h-14 w-full items-center gap-3 rounded-xl border px-4 py-3 text-left text-[15px] transition-all disabled:cursor-default ${STATE_CLASS[state]} ${className}`}
    >
      <span className={`grid size-7 shrink-0 place-items-center rounded-full border text-xs ${mono} ${state === 'right' ? 'border-success bg-success text-white' : state === 'wrong' ? 'border-danger bg-danger text-white' : 'border-line-strong text-fg-subtle'}`} aria-hidden="true">
        {state === 'right' ? <Check className="size-4" /> : state === 'wrong' ? <X className="size-4" /> : badge}
      </span>
      <span className="min-w-0 flex-1">{children}</span>
    </button>
  )
}

function AnswerInput({ q, value, onChange, onSubmit, locked, result, wrongTry }) {
  const revealed = result?.correct
  const stateOf = (isChosen, isAnswer) => {
    if (revealed && isAnswer) return 'right'
    if (wrongTry && isChosen) return 'wrong'
    return isChosen ? 'selected' : 'idle'
  }
  if (q.type === 'mcq') {
    return (
      <div role="radiogroup" aria-label="Choices" className={`grid gap-2.5 ${wrongTry ? 'animate-[vv-shake_.35s]' : ''}`}>
        {q.options.map((option, i) => (
          <Choice key={i} state={stateOf(value === i, revealed && result.answer === option)} locked={locked} onClick={() => onChange(i)} badge={'ABCD'[i]}>{option}</Choice>
        ))}
      </div>
    )
  }
  if (q.type === 'tf') {
    return (
      <div role="radiogroup" aria-label="True or false" className={`grid grid-cols-2 gap-2.5 ${wrongTry ? 'animate-[vv-shake_.35s]' : ''}`}>
        {[true, false].map((v) => (
          <Choice key={String(v)} state={stateOf(value === v, revealed && result.answer === (v ? 'True' : 'False'))} locked={locked} onClick={() => onChange(v)} badge={v ? 'T' : 'F'} className="justify-center text-base font-medium">
            {v ? 'True' : 'False'}
          </Choice>
        ))}
      </div>
    )
  }
  const tone = revealed ? 'border-success bg-success-soft' : wrongTry ? 'border-danger bg-danger-soft' : 'border-line bg-surface hover:border-line-strong focus-visible:border-fg'
  const common = {
    value: value ?? '',
    disabled: locked,
    onChange: (e) => onChange(e.target.value),
    'aria-label': 'Your answer',
    autoCapitalize: 'off',
    autoCorrect: 'off',
    spellCheck: false,
    className: `w-full rounded-xl border font-mono text-sm text-fg outline-none transition-colors placeholder:font-sans placeholder:text-fg-subtle disabled:opacity-80 ${tone} ${wrongTry ? 'animate-[vv-shake_.35s]' : ''}`,
  }
  if (q.type === 'blank') {
    return <input type="text" maxLength={40} autoFocus onKeyDown={(e) => { if (e.key === 'Enter') onSubmit() }} placeholder="Type the missing word" {...common} className={`${common.className} h-12 px-4`} />
  }
  return <textarea rows={3} maxLength={200} autoFocus placeholder="Type exactly what appears on the screen" {...common} className={`${common.className} resize-none p-4`} />
}

function LessonBody({ lesson, file }) {
  return (
    <div className="space-y-4">
      <p className="text-[15px] leading-relaxed text-fg">{lesson.intro}</p>
      <ul className="space-y-2.5">
        {lesson.points.map((point) => (
          <li key={point} className="flex gap-3 text-sm leading-relaxed text-fg-muted">
            <span className="mt-2 size-1.5 shrink-0 rounded-full bg-fg-subtle" aria-hidden="true" />
            <span>{point}</span>
          </li>
        ))}
      </ul>
      <Code code={lesson.code} file={file} />
      <p className="text-[13px] text-fg-subtle">{lesson.codeNote}</p>
      <p className="rounded-xl border border-line bg-surface-2 px-4 py-3 text-sm text-fg"><span aria-hidden="true">💡</span> {lesson.tip}</p>
    </div>
  )
}

function Dots({ questions, index, onJump, missed }) {
  return (
    <ol className="flex flex-wrap items-center gap-2" aria-label="Questions in this section">
      {questions.map((q, i) => (
        <li key={q.id}>
          <button
            type="button"
            onClick={() => onJump(i)}
            title={`Question ${i + 1}${q.done ? ' (done)' : missed.includes(q.id) ? ' (to try again)' : ''}`}
            aria-label={`Question ${i + 1}${q.done ? ', done' : missed.includes(q.id) ? ', to try again' : ''}`}
            aria-current={i === index ? 'step' : undefined}
            className={`grid size-6 place-items-center rounded-full text-[10px] transition-all ${mono} ${q.done ? 'bg-fg text-bg' : missed.includes(q.id) ? 'border border-dashed border-fg-muted text-fg-muted hover:border-fg hover:text-fg' : 'border border-line-strong text-fg-subtle hover:border-fg hover:text-fg'} ${i === index ? 'ring-2 ring-fg ring-offset-2 ring-offset-bg' : ''}`}
          >
            {q.done ? <Check className="size-3" aria-hidden="true" /> : i + 1}
          </button>
        </li>
      ))}
    </ol>
  )
}

export default function PracticeSection({ language = 'c' }) {
  const { section } = useParams()
  const navigate = useNavigate()
  const { updateGamification } = useAuth()
  const { data, loading, error } = useAsync(() => fetchPracticeSection(language, section), `practice-${language}-${section}`)

  if (loading) return <LoadingBlock label="Opening questions…" />
  if (error) return (
    <div className="mx-auto max-w-2xl space-y-4">
      <ErrorBlock message={error} />
      <Link to={zonePath(language)} className={buttonClasses({ variant: 'secondary' })}>Back to the quiz zone</Link>
    </div>
  )
  return <Player key={`${language}-${section}`} language={language} data={data} navigate={navigate} updateGamification={updateGamification} />
}

function Player({ language, data, navigate, updateGamification }) {
  const { file } = PRACTICE_LANGUAGES[language]
  const { section: info, lesson, next, pointsEach, sectionBonus } = data
  const [questions, setQuestions] = useState(data.questions)
  const firstOpen = questions.findIndex((q) => !q.done)
  const [index, setIndex] = useState(firstOpen === -1 ? 0 : firstOpen)
  const [value, setValue] = useState(null)
  const [result, setResult] = useState(null) // outcome of the last check: { correct, explain, answer, reward }
  const [shown, setShown] = useState(null) // answer shown by "I don't know": { answer, explain }. The student still picks it themselves.
  const [wrongTry, setWrongTry] = useState(false)
  const fresh = data.questions.every((x) => !x.done && !x.attempts)
  const [intro, setIntro] = useState(fresh && Boolean(lesson)) // new here? lesson first
  const [lessonOpen, setLessonOpen] = useState(false)
  const [bonus, setBonus] = useState(null) // section bonus earned this visit
  const [missed, setMissed] = useState([]) // ids the student gave up on this visit
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [finished, setFinished] = useState(false)
  const [combo, setCombo] = useState(0) // right answers in a row this visit
  const topRef = useRef(null)

  const q = questions[index]
  const closed = Boolean(result?.correct)
  const doneCount = questions.filter((x) => x.done).length
  const ready = value !== null && value !== ''

  const go = useCallback((i) => {
    setIndex(i)
    setValue(null)
    setResult(null)
    setShown(null)
    setWrongTry(false)
    setMessage('')
    topRef.current?.scrollIntoView({ block: 'nearest' })
  }, [])

  // Questions the student gave up on are not offered again until they choose to retry them.
  const waiting = (x) => !x.done && !missed.includes(x.id)
  const advance = () => {
    const after = questions.findIndex((x, i) => i > index && waiting(x))
    if (after !== -1) return go(after)
    const before = questions.findIndex(waiting)
    if (before !== -1) return go(before)
    setFinished(true)
  }

  const skip = () => {
    const after = questions.findIndex((x, i) => i > index && !x.done)
    go(after !== -1 ? after : (index + 1) % questions.length)
  }

  const change = (v) => {
    if (closed) return
    setValue(v)
    // Picking something new after a miss starts a fresh try.
    if (wrongTry) { setWrongTry(false); setResult(null) }
  }

  const submit = async () => {
    if (busy || closed || !ready) return
    setBusy(true)
    setMessage('')
    try {
      const res = await answerPractice(language, q.id, value)
      setResult(res)
      if (res.correct) {
        setWrongTry(false)
        setCombo((n) => n + 1)
        if (res.bonus) setBonus(res.bonus)
        setQuestions((list) => list.map((x) => (x.id === q.id ? { ...x, done: true } : x)))
        if (res.reward) updateGamification({ points: res.reward.totalPoints, level: res.reward.level })
        clearAsyncCache()
      } else {
        setWrongTry(true)
        setCombo(0)
      }
    } catch (err) {
      setMessage(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const reveal = async () => {
    setBusy(true)
    try {
      const res = await revealPractice(language, q.id)
      setWrongTry(false)
      setMissed((list) => (list.includes(q.id) ? list : [...list, q.id]))
      setResult(null)
      setShown(res)
    } catch (err) {
      setMessage(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  // Keyboard: A-D / 1-4 or T / F pick, Enter checks and then moves on. Never while typing in a text box.
  useEffect(() => {
    if (finished || intro) return undefined
    const onKey = (e) => {
      if (e.metaKey || e.altKey) return
      const typing = e.target instanceof HTMLElement && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)
      if (intro) return
      if (e.key === 'Enter' && !(e.target instanceof HTMLButtonElement) && (!typing || e.ctrlKey || e.target.tagName === 'INPUT')) {
        e.preventDefault()
        if (closed) advance()
        else submit()
        return
      }
      if (typing || e.ctrlKey || closed) return
      const k = e.key.toLowerCase()
      if (q.type === 'mcq') {
        const i = 'abcd'.indexOf(k) !== -1 ? 'abcd'.indexOf(k) : ['1', '2', '3', '4'].indexOf(k)
        if (i !== -1) change(i)
      } else if (q.type === 'tf') {
        if (k === 't') change(true)
        if (k === 'f') change(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  if (finished) {
    return (
      <div className="relative mx-auto max-w-xl space-y-5 rounded-2xl border border-line bg-surface p-8 text-center">
        <Confetti />
        <p className="text-5xl" aria-hidden="true">🎉</p>
        <h2 className="text-xl font-semibold tracking-tight text-fg">{info.title} complete!</h2>
        {bonus && <p className="mx-auto inline-flex items-center gap-2 rounded-full border border-success/40 bg-success-soft px-4 py-1.5 text-sm text-success">🎁 +{bonus.points} bonus points for finishing this section</p>}
        <p className="text-sm text-fg-muted">
          {missed.length === 0
            ? `You finished all ${questions.length} questions. Great work.`
            : `You solved ${doneCount} of ${questions.length}. ${missed.length} ${missed.length === 1 ? 'question is' : 'questions are'} still waiting for you, and that is completely fine.`}
        </p>
        <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
          {missed.length > 0 && <button type="button" onClick={() => { const first = questions.findIndex((x) => missed.includes(x.id)); setMissed([]); setFinished(false); go(first) }} className={buttonClasses({ size: 'lg' })}>Try the {missed.length} again</button>}
          {lesson && <button type="button" onClick={() => setLessonOpen(true)} className={buttonClasses({ variant: 'secondary', size: 'lg' })}><BookOpen className="size-4" aria-hidden="true" /> Read the lesson</button>}
          {next && !next.locked && <button type="button" onClick={() => navigate(zonePath(language, next.slug))} className={buttonClasses({ variant: missed.length ? 'secondary' : 'primary', size: 'lg' })}>Next: {next.title} <ArrowRight className="size-4" aria-hidden="true" /></button>}
          <Link to={zonePath(language)} className={buttonClasses({ variant: 'secondary', size: 'lg' })}>All sections</Link>
        </div>
        {next?.locked && <p className="text-[13px] text-fg-subtle">The next section, {next.title}, is locked. Ask your admin to unlock it.</p>}
        {lessonOpen && <Modal title={`${info.title} lesson`} onClose={() => setLessonOpen(false)}><LessonBody lesson={lesson} file={file} /></Modal>}
      </div>
    )
  }

  if (intro) {
    return (
      <div className="mx-auto max-w-2xl space-y-5">
        <Link to={zonePath(language)} className="inline-flex items-center gap-1.5 text-[13px] text-fg-muted transition-colors hover:text-fg">
          <ArrowLeft className="size-3.5" aria-hidden="true" /> Quiz zone
        </Link>
        <header className="flex items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl border border-line bg-surface text-xl" aria-hidden="true">{info.emoji}</span>
          <div className="min-w-0">
            <p className="text-xs text-fg-subtle">New here? One minute of reading first</p>
            <h2 className="text-lg font-semibold tracking-tight text-fg">{info.title}</h2>
          </div>
        </header>
        <section className="animate-[vv-rise_.3s_var(--ease-out)] space-y-4 rounded-2xl border border-line bg-surface p-5 sm:p-7" aria-label="Quick lesson">
          <p className="flex items-center gap-2 text-xs text-fg-muted"><BookOpen className="size-3.5" aria-hidden="true" /> Quick lesson</p>
          <LessonBody lesson={lesson} file={file} />
          <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:items-center sm:justify-between">
            <button type="button" onClick={() => setIntro(false)} className={buttonClasses({ variant: 'ghost', className: 'w-full sm:w-auto' })}>I already know this</button>
            <button type="button" autoFocus onClick={() => setIntro(false)} className={buttonClasses({ size: 'lg', className: 'w-full sm:w-auto' })}>Got it, start the questions <ArrowRight className="size-4" aria-hidden="true" /></button>
          </div>
        </section>
        <p className="text-center text-xs text-fg-subtle">You can open this lesson again any time from the questions page. Not sure of an answer? Tap I don't know and we will show it.</p>
      </div>
    )
  }

  const showAnswerLine = result?.correct && (q.type === 'blank' || q.type === 'output')

  return (
    <div ref={topRef} className="mx-auto max-w-2xl space-y-5 pb-24 sm:pb-0">
      <div className="flex items-center justify-between gap-3">
        <Link to={zonePath(language)} className="inline-flex items-center gap-1.5 text-[13px] text-fg-muted transition-colors hover:text-fg">
          <ArrowLeft className="size-3.5" aria-hidden="true" /> Quiz zone
        </Link>
        <div className="flex items-center gap-2">
          {lesson && (
            <button type="button" onClick={() => setLessonOpen(true)} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1 text-xs text-fg-muted transition-colors hover:border-line-strong hover:text-fg">
              <BookOpen className="size-3.5" aria-hidden="true" /> Lesson
            </button>
          )}
          {combo >= 2 && <span key={combo} className="animate-pop rounded-full border border-line bg-surface px-2.5 py-0.5 text-xs text-fg"><span aria-hidden="true">🔥</span> {combo} in a row</span>}
          <span className={`text-xs text-fg-subtle ${mono}`}>{doneCount}/{questions.length} done</span>
        </div>
      </div>

      <header className="flex items-center gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl border border-line bg-surface text-xl" aria-hidden="true">{info.emoji}</span>
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold tracking-tight text-fg">{info.title}</h2>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuemin={0} aria-valuemax={questions.length} aria-valuenow={doneCount} aria-label="Section progress">
            <div className="h-full rounded-full bg-fg transition-[width] duration-500" style={{ width: `${(doneCount / questions.length) * 100}%` }} />
          </div>
        </div>
      </header>

      <Dots questions={questions} index={index} onJump={go} missed={missed} />

      <section key={q.id} aria-label={`Question ${index + 1}`} className="animate-[vv-rise_.3s_var(--ease-out)] space-y-5 rounded-2xl border border-line bg-surface p-5 sm:p-7">
        <div className="flex items-center justify-between gap-2">
          <span className="rounded-full border border-line px-2.5 py-0.5 text-[11px] text-fg-muted">{TYPE_LABEL[q.type]}</span>
          <span className={`text-xs text-fg-subtle ${mono}`}>{index + 1} / {questions.length}</span>
        </div>

        <div className="space-y-1.5">
          <h3 className="text-xl leading-snug font-semibold tracking-tight text-fg">{q.prompt}</h3>
          <p className="text-[13px] text-fg-subtle">{TYPE_HINT[q.type]}</p>
        </div>

        {q.code && <Code code={q.code} file={file} />}

        {q.done && !result && (
          <p className="flex items-center gap-2 rounded-xl border border-success/40 bg-success-soft px-4 py-2.5 text-[13px] text-success">
            <Check className="size-4" aria-hidden="true" /> You already solved this one. Answer again for practice.
          </p>
        )}

        <AnswerInput q={q} value={value} onChange={change} onSubmit={submit} locked={closed} result={result} wrongTry={wrongTry} />

        {message && <p role="alert" className="text-[13px] text-danger">{message}</p>}

        {result && (
          <div role="status" className={`animate-pop space-y-4 rounded-xl border border-l-4 p-4 sm:p-5 ${result.correct ? 'border-success/50 bg-success-soft' : 'border-danger/50 bg-danger-soft'}`}>
            <div className="flex items-start gap-3">
              <span className={`mt-0.5 grid size-8 shrink-0 place-items-center rounded-full text-white ${result.correct ? 'bg-success' : 'bg-danger'}`} aria-hidden="true">
                {result.correct ? <Check className="size-4" /> : <X className="size-4" />}
              </span>
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-base font-semibold text-fg">
                  {result.correct ? 'Correct!' : 'Not quite'}
                  {result.correct && result.reward && <span className="rounded-full bg-success px-2 py-0.5 text-xs font-medium text-white">+{result.reward.points} points</span>}
                  {result.bonus && <span className="rounded-full bg-success px-2 py-0.5 text-xs font-medium text-white">🏁 +{result.bonus.points} section bonus</span>}
                  {result.reward?.levelUp && <span className="rounded-full border border-success px-2 py-0.5 text-xs font-medium text-success">Level {result.reward.level} 🎉</span>}
                </p>
                <p className="mt-0.5 text-[13px] text-fg-muted">
                  {result.correct ? 'Nice work.' : shown ? 'Check the answer below and try again.' : 'Pick again, or tap I don\'t know to see the answer.'}
                </p>
              </div>
            </div>

            {showAnswerLine && (
              <div>
                <p className="mb-1.5 text-xs font-medium text-fg-muted">Answer</p>
                <p className="rounded-lg border border-line-strong bg-bg px-3.5 py-2.5 font-mono text-[15px] break-words whitespace-pre-wrap text-fg">{result.answer}</p>
              </div>
            )}

            {result.correct && result.explain && (
              <div>
                <p className="mb-1.5 text-xs font-medium text-fg-muted">What it means</p>
                <p className="text-[15px] leading-relaxed text-fg">{result.explain}</p>
              </div>
            )}
          </div>
        )}

        {/* "I don't know": the answer is shown, but the student still chooses and checks it themselves. */}
        {shown && !result?.correct && (
          <div role="status" className="animate-pop space-y-4 rounded-xl border border-l-4 border-warn/60 bg-warn-soft p-4 sm:p-5">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-warn text-white" aria-hidden="true"><BookOpen className="size-4" /></span>
              <div className="min-w-0 flex-1">
                <p className="text-base font-semibold text-fg">No worries, here is the answer</p>
                <p className="mt-0.5 text-[13px] text-fg-muted">Now pick it yourself above and press Check answer, so it sticks.</p>
              </div>
            </div>
            <div>
              <p className="mb-1.5 text-xs font-medium text-fg-muted">Answer</p>
              <p className="rounded-lg border border-line-strong bg-bg px-3.5 py-2.5 font-mono text-[15px] break-words whitespace-pre-wrap text-fg">{shown.answer}</p>
            </div>
            {shown.explain && (
              <div>
                <p className="mb-1.5 text-xs font-medium text-fg-muted">What it means</p>
                <p className="text-[15px] leading-relaxed text-fg">{shown.explain}</p>
              </div>
            )}
            {lesson && (
              <button type="button" onClick={() => setLessonOpen(true)} className={buttonClasses({ variant: 'secondary', className: 'w-full sm:w-auto' })}>
                <BookOpen className="size-4" aria-hidden="true" /> Read the {info.title} lesson
              </button>
            )}
          </div>
        )}

        {/* Sticky on phones so the main button is always under the thumb. */}
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-bg/95 p-3 backdrop-blur sm:static sm:z-auto sm:border-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none">
          <div className="mx-auto flex max-w-2xl flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex gap-2">
              {!closed && !shown && (
                <button type="button" onClick={reveal} disabled={busy} className={buttonClasses({ variant: 'secondary', className: 'flex-1 sm:flex-none' })}>
                  <CircleHelp className="size-4" aria-hidden="true" /> I don&apos;t know
                </button>
              )}
              {!closed && (
                <button type="button" onClick={skip} className={buttonClasses({ variant: 'ghost', className: 'flex-1 sm:flex-none' })}>
                  <SkipForward className="size-4" aria-hidden="true" /> Skip
                </button>
              )}
            </div>
            {closed ? (
              <button type="button" onClick={() => advance()} autoFocus className={buttonClasses({ size: 'lg', className: 'w-full sm:w-auto' })}>
                {questions.every((x) => x.done || missed.includes(x.id)) ? 'Finish' : 'Next question'} <ArrowRight className="size-4" aria-hidden="true" />
              </button>
            ) : (
              <button type="button" onClick={submit} disabled={busy || !ready} className={buttonClasses({ size: 'lg', className: 'w-full sm:w-auto' })}>
                {busy ? 'Checking…' : 'Check answer'} {!busy && <CornerDownLeft className="hidden size-3.5 opacity-60 sm:block" aria-hidden="true" />}
              </button>
            )}
          </div>
        </div>
      </section>

      {lessonOpen && <Modal title={`${info.title} lesson`} onClose={() => setLessonOpen(false)}><LessonBody lesson={lesson} file={file} /></Modal>}

      <p className="hidden text-center text-xs text-fg-subtle sm:block">
        {q.type === 'mcq' ? 'Tip: press A, B, C or D, then Enter. ' : q.type === 'tf' ? 'Tip: press T or F, then Enter. ' : ''}You earn {pointsEach} points for each question the first time you get it right, and +{sectionBonus} bonus when you finish all {questions.length}.
      </p>
    </div>
  )
}

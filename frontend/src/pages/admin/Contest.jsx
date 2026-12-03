import { useCallback, useEffect, useState } from 'react'
import { CalendarDays, Check, ClipboardPaste, Lock, Plus, Shuffle, Trash2 } from 'lucide-react'
import AdminTabs from './AdminTabs'
import { fetchContestDay, fetchContestDays, planContestDays, saveContestDay, shuffleContestDay } from '../../api/contest'
import { getErrorMessage } from '../../api/client'
import { ErrorBlock } from '../../components/States'
import { parseQuestions } from '../../utils/contestPaste'

const mono = 'font-mono tabular-nums'
const panel = 'rounded-2xl border border-line bg-surface'
const MAX = 15
const LETTERS = ['A', 'B', 'C', 'D']
const TOPICS = [['mixed', 'Mixed'], ['C', 'C'], ['Python', 'Python'], ['JavaScript', 'JavaScript']]
const blank = () => ({ text: '', options: ['', '', '', ''], answer: 0, explain: '', topic: '' })
const input = 'w-full rounded-lg border border-line bg-bg px-3 py-2 text-[13.5px] text-fg placeholder:text-fg-subtle focus:border-line-strong focus:outline-none disabled:opacity-60'

const dayLabel = (date, today) => {
  if (date === today) return 'Today'
  const d = new Date(`${date}T00:00:00Z`)
  return new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(d)
}

/** One question's form: text, up to four options with the right one picked, and an optional explanation. */
function QuestionForm({ q, n, onChange, onRemove, locked }) {
  const set = (patch) => onChange({ ...q, ...patch })
  return (
    <li className={`p-4 ${panel}`}>
      <div className="mb-3 flex items-center justify-between">
        <span className="flex items-center gap-2">
          <span className={`text-xs font-semibold text-fg-muted ${mono}`}>Question {n}</span>
          {q.topic && <span className="rounded-full bg-inset px-2 py-0.5 text-[11px] text-fg">{q.topic}</span>}
        </span>
        {!locked && (
          <button type="button" onClick={onRemove} aria-label={`Remove question ${n}`} className="grid size-7 place-items-center rounded-md text-fg-subtle hover:bg-danger-soft hover:text-danger">
            <Trash2 className="size-3.5" aria-hidden="true" />
          </button>
        )}
      </div>
      <textarea value={q.text} disabled={locked} onChange={(e) => set({ text: e.target.value })} rows={2} maxLength={500} placeholder="Which function prints text in C?" aria-label={`Question ${n} text`} className={input} />
      <fieldset className="mt-3 grid gap-2 sm:grid-cols-2">
        <legend className="sr-only">Options for question {n}. Pick the right one.</legend>
        {q.options.map((option, i) => (
          <div key={i} className={`flex items-center gap-2 rounded-lg border p-1.5 pl-2 ${q.answer === i ? 'border-success/50 bg-success-soft' : 'border-line'}`}>
            <label className="flex shrink-0 cursor-pointer items-center gap-1.5" title="Mark as the right answer">
              <input type="radio" name={`answer-${n}`} checked={q.answer === i} disabled={locked} onChange={() => set({ answer: i })} className="accent-[var(--success)]" />
              <span className={`text-xs font-semibold text-fg-muted ${mono}`}>{LETTERS[i]}</span>
            </label>
            <input value={option} disabled={locked} maxLength={200} onChange={(e) => set({ options: q.options.map((o, j) => (j === i ? e.target.value : o)) })}
              placeholder={i < 2 ? `Option ${LETTERS[i]}` : `Option ${LETTERS[i]} (optional)`} aria-label={`Question ${n} option ${LETTERS[i]}`} className="min-w-0 flex-1 bg-transparent px-1 py-1 text-[13.5px] text-fg placeholder:text-fg-subtle focus:outline-none" />
          </div>
        ))}
      </fieldset>
      <input value={q.explain} disabled={locked} maxLength={500} onChange={(e) => set({ explain: e.target.value })} placeholder="Why it is right (optional, shown after answering)" aria-label={`Question ${n} explanation`} className={`mt-2 ${input}`} />
    </li>
  )
}

// Form state keeps four option boxes; only filled ones are saved, and the right answer moves with them.
const toForm = (q) => ({ ...q, explain: q.explain ?? '', topic: q.topic ?? '', options: [...q.options, '', '', '', ''].slice(0, 4) })
function toSave(q) {
  const kept = q.options.map((o, i) => ({ o: o.trim(), i })).filter(({ o }) => o)
  return { text: q.text.trim(), options: kept.map(({ o }) => o), answer: kept.findIndex(({ i }) => i === q.answer), explain: (q.explain ?? '').trim(), topic: q.topic ?? '' }
}

export default function AdminContest() {
  const [days, setDays] = useState(null)
  const [today, setToday] = useState('')
  const [date, setDate] = useState('')
  const [day, setDay] = useState(null)
  const [questions, setQuestions] = useState([])
  const [error, setError] = useState('')
  const [message, setMessage] = useState(null)
  const [saving, setSaving] = useState(false)
  const [paste, setPaste] = useState(null)

  const loadDays = useCallback(async () => {
    try {
      const data = await fetchContestDays()
      setDays(data.days)
      setToday(data.today)
      setDate((d) => d || data.today)
    } catch (e) { setError(getErrorMessage(e, 'Could not load the contest days.')) }
  }, [])
  useEffect(() => { loadDays() }, [loadDays])

  useEffect(() => {
    if (!date) return
    let live = true
    setDay(null)
    setMessage(null)
    fetchContestDay(date).then((d) => {
      if (!live) return
      setDay(d)
      setQuestions(d.questions.length ? d.questions.map(toForm) : [blank()])
    }).catch((e) => live && setError(getErrorMessage(e, 'Could not load that day.')))
    return () => { live = false }
  }, [date])

  const save = async () => {
    setSaving(true)
    setMessage(null)
    try {
      const saved = await saveContestDay(date, questions.map(toSave))
      setDay(saved)
      setQuestions(saved.questions.map(toForm))
      setMessage({ tone: 'good', text: `Saved ${saved.questions.length} ${saved.questions.length === 1 ? 'question' : 'questions'} for ${dayLabel(date, today)}.` })
      loadDays()
    } catch (e) {
      setMessage({ tone: 'bad', text: getErrorMessage(e, 'Could not save.') })
    } finally { setSaving(false) }
  }

  const [shuffling, setShuffling] = useState(false)
  const shuffle = async (topic = day?.topic ?? 'mixed') => {
    setShuffling(true)
    setMessage(null)
    try {
      const fresh = await shuffleContestDay(date, topic)
      setDay(fresh)
      setQuestions(fresh.questions.map(toForm))
      setMessage({ tone: 'good', text: `Picked ${fresh.questions.length} random ${fresh.topic === 'mixed' ? 'mixed' : fresh.topic} questions for ${dayLabel(date, today)}.` })
      loadDays()
    } catch (e) { setMessage({ tone: 'bad', text: getErrorMessage(e, 'Could not shuffle.') }) } finally { setShuffling(false) }
  }

  // Plan several days in one go, e.g. the next 5 days all C.
  const [plan, setPlan] = useState({ topic: 'C', days: 5 })
  const [planning, setPlanning] = useState(false)
  const [planNote, setPlanNote] = useState(null)
  const runPlan = async () => {
    setPlanning(true)
    setPlanNote(null)
    try {
      const r = await planContestDays(plan.topic, plan.days)
      const name = r.topic === 'mixed' ? 'mixed' : r.topic
      const skipped = r.skipped.length ? ` ${r.skipped.map((d) => dayLabel(d, today)).join(', ')} already played, so kept as is.` : ''
      setPlanNote({ tone: 'good', text: `Done: ${r.planned.length} ${r.planned.length === 1 ? 'day' : 'days'} of random ${name} questions (${r.planned.map((d) => dayLabel(d, today)).join(', ')}).${skipped}` })
      loadDays()
      const d = await fetchContestDay(date)
      setDay(d)
      setQuestions(d.questions.length ? d.questions.map(toForm) : [blank()])
    } catch (e) {
      setPlanNote({ tone: 'bad', text: getErrorMessage(e, 'Could not plan the days.') })
    } finally { setPlanning(false) }
  }

  const parsed = paste !== null ? parseQuestions(paste) : null
  const usePaste = () => {
    const filled = questions.filter((q) => q.text.trim())
    setQuestions([...filled, ...parsed.questions.map(toForm)].slice(0, MAX))
    setPaste(null)
  }

  const locked = Boolean(day?.locked)
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <AdminTabs active="contest" />
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-fg">Daily contest</h1>
        <p className="mt-1 text-[13px] text-fg-muted">Nothing to do here day to day: each day gets {MAX} questions picked at random from a bank of 300 easy ones (5 C, 5 Python, 5 JavaScript), the same for everyone, played 8 PM to 12 AM India time. Pick a language for any day (C, Python or JavaScript only) or keep it mixed, press Shuffle for a new random set, or edit any question before anyone plays.</p>
      </div>
      {error && <ErrorBlock message={error} />}

      <section aria-label="Plan ahead" className={`${panel} flex flex-wrap items-center gap-x-3 gap-y-2 p-4`}>
        <CalendarDays className="size-4 text-fg-muted" aria-hidden="true" />
        <span className="text-[13.5px] text-fg">Plan the next</span>
        <select value={plan.days} onChange={(e) => setPlan((p) => ({ ...p, days: Number(e.target.value) }))} aria-label="Number of days" className="h-8 rounded-lg border border-line bg-bg px-2 text-[13px] text-fg">
          {[1, 3, 5, 7, 14].map((n) => <option key={n} value={n}>{n} {n === 1 ? 'day' : 'days'}</option>)}
        </select>
        <span className="text-[13.5px] text-fg">with random</span>
        <select value={plan.topic} onChange={(e) => setPlan((p) => ({ ...p, topic: e.target.value }))} aria-label="Language" className="h-8 rounded-lg border border-line bg-bg px-2 text-[13px] text-fg">
          {TOPICS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
        <span className="text-[13.5px] text-fg">questions</span>
        <button type="button" onClick={runPlan} disabled={planning} className="ml-auto inline-flex h-9 items-center gap-1.5 rounded-full bg-cta px-4 text-[13px] font-medium text-cta-fg transition-colors hover:bg-cta-hover disabled:opacity-60">
          <Shuffle className="size-3.5" aria-hidden="true" />{planning ? 'Planning…' : 'Plan'}
        </button>
        <p className="w-full text-[12px] text-fg-subtle">Starts today. Each day gets its own random 15. Days someone already played are not changed.</p>
        {planNote && <p role="status" className={`w-full text-[12.5px] ${planNote.tone === 'good' ? 'text-success' : 'text-danger'}`}>{planNote.text}</p>}
      </section>

      <nav aria-label="Days" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
        {(days ?? []).map((d) => {
          const past = d.date < today
          const active = d.date === date
          return (
            <button key={d.date} type="button" onClick={() => setDate(d.date)} aria-current={active ? 'date' : undefined}
              className={`flex w-28 shrink-0 flex-col items-start rounded-xl border px-3 py-2 whitespace-nowrap text-left transition-colors ${active ? 'border-fg bg-surface-2' : 'border-line bg-surface hover:border-line-strong'} ${past ? 'opacity-70' : ''}`}>
              <span className={`text-[12px] font-medium ${d.date === today ? 'text-fg' : 'text-fg-muted'}`}>{dayLabel(d.date, today)}</span>
              <span className={`mt-0.5 text-[11px] ${d.questions ? 'text-success' : 'text-fg-subtle'} ${mono}`}>
                {d.questions ? (d.topic && d.topic !== 'mixed' ? `${d.topic} · ${d.questions}` : `Mixed · ${d.questions}`) : past ? 'none' : 'auto 15'}
              </span>
              {d.players > 0 && <span className={`text-[10.5px] text-fg-subtle ${mono}`}>{d.players} played</span>}
            </button>
          )
        })}
      </nav>

      {!day ? <div className="skeleton h-64 rounded-2xl" role="status" aria-label="Loading the day" /> : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-medium text-fg">{dayLabel(date, today)} · <span className={mono}>{date}</span>
              {locked && <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-inset px-2 py-0.5 text-xs font-normal text-fg-muted"><Lock className="size-3" aria-hidden="true" />{day.players} played, locked</span>}
            </p>
            {!locked && (
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={() => setPaste(paste === null ? '' : null)} className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line px-3.5 text-[13px] text-fg transition-colors hover:border-line-strong">
                  <ClipboardPaste className="size-3.5" aria-hidden="true" /> Paste many
                </button>
                {date >= today && (
                  <div role="radiogroup" aria-label="Language for this day" className="flex rounded-full bg-inset p-0.5">
                    {TOPICS.map(([id, label]) => (
                      <button key={id} type="button" role="radio" aria-checked={day.topic === id} disabled={shuffling}
                        onClick={() => { if (day.topic !== id) shuffle(id) }}
                        title={id === 'mixed' ? '5 C, 5 Python and 5 JavaScript' : `All 15 from ${label}`}
                        className={`h-8 rounded-full px-3 text-[12.5px] font-medium transition-colors disabled:opacity-60 ${day.topic === id ? 'bg-surface text-fg shadow-[0_0_0_1px_var(--line-strong)]' : 'text-fg-muted hover:text-fg'}`}>
                        {label}
                      </button>
                    ))}
                  </div>
                )}
                {date >= today && (
                  <button type="button" onClick={() => shuffle()} disabled={shuffling} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-cta px-4 text-[13px] font-medium text-cta-fg transition-colors hover:bg-cta-hover disabled:opacity-60">
                    <Shuffle className="size-3.5" aria-hidden="true" /> {shuffling ? 'Picking…' : 'Shuffle'}
                  </button>
                )}
              </div>
            )}
          </div>

          {paste !== null && (
            <section aria-label="Paste questions" className={`space-y-3 p-4 ${panel}`}>
              <p className="text-[13px] text-fg-muted">One question per block. Mark the right option with <code className="rounded bg-inset px-1">*</code> at the end. <code className="rounded bg-inset px-1">E:</code> adds an explanation.</p>
              <textarea value={paste} onChange={(e) => setPaste(e.target.value)} rows={9} className={`${input} font-mono text-[12.5px]`} aria-label="Questions to paste"
                placeholder={'Q: Which function prints text in C?\n- printf *\n- scanf\n- main\nE: printf writes to the screen.\n\nQ: Which symbol ends a statement in C?\n- ; *\n- :\n- .'} />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className={`text-[12.5px] ${parsed.errors.length ? 'text-danger' : 'text-fg-muted'}`}>
                  {parsed.errors[0] ?? `${parsed.questions.length} ${parsed.questions.length === 1 ? 'question' : 'questions'} found`}
                </p>
                <button type="button" onClick={usePaste} disabled={!parsed.questions.length || parsed.errors.length > 0} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-cta px-4 text-[13px] font-medium text-cta-fg disabled:opacity-50">
                  Add them
                </button>
              </div>
            </section>
          )}

          <ol className="space-y-3">
            {questions.map((q, i) => (
              <QuestionForm key={i} q={q} n={i + 1} locked={locked}
                onChange={(next) => setQuestions((list) => list.map((x, j) => (j === i ? next : x)))}
                onRemove={() => setQuestions((list) => (list.length > 1 ? list.filter((_, j) => j !== i) : [blank()]))} />
            ))}
          </ol>

          {!locked && (
            <div className="sticky bottom-0 -mx-4 flex flex-wrap items-center justify-between gap-3 border-t border-line bg-bg/90 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-xl sm:border">
              <button type="button" onClick={() => setQuestions((list) => [...list, blank()])} disabled={questions.length >= MAX} className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line px-3.5 text-[13px] text-fg transition-colors hover:border-line-strong disabled:opacity-50">
                <Plus className="size-3.5" aria-hidden="true" /> Add question <span className={`text-fg-subtle ${mono}`}>{questions.length}/{MAX}</span>
              </button>
              <div className="flex items-center gap-3">
                {message && <p role={message.tone === 'bad' ? 'alert' : 'status'} className={`text-[12.5px] ${message.tone === 'bad' ? 'text-danger' : 'text-success'}`}>{message.text}</p>}
                <button type="button" onClick={save} disabled={saving} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-cta px-5 text-[13px] font-semibold text-cta-fg transition-colors hover:bg-cta-hover disabled:opacity-60">
                  <Check className="size-3.5" aria-hidden="true" /> {saving ? 'Saving…' : 'Save day'}
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}

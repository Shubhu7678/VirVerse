import { useRef, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { completeOnboarding } from '../api/onboarding'
import { getErrorMessage } from '../api/client'
import { taskPath } from '../utils/languageRoutes'
import { saveGoal } from '../utils/streak'

const LANGUAGES = [
  { id: 'c', emoji: '🅲', name: 'C programming', text: 'The classic. Learn how computers really work.' },
  { id: 'python', emoji: '🐍', name: 'Python', text: 'Easy to read. A friendly first language.' },
  { id: 'javascript', emoji: '🟨', name: 'JavaScript', text: 'The language of the web.' },
  { id: 'html', emoji: '🌐', name: 'HTML', text: 'Build your first web page, step by step.' },
]
const GOALS = [
  { id: 1, emoji: '🌱', name: 'Light', text: '1 question a day', hint: 'About 5 minutes' },
  { id: 3, emoji: '🔥', name: 'Steady', text: '3 questions a day', hint: 'About 15 minutes' },
  { id: 5, emoji: '🚀', name: 'Serious', text: '5 questions a day', hint: 'About 30 minutes' },
]

function Choice({ selected, onClick, emoji, name, text, hint }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onClick}
      className={`flex w-full items-center gap-4 rounded-2xl border p-4 text-left transition-colors sm:p-5 ${selected ? 'border-fg bg-surface-2' : 'border-line bg-surface hover:border-line-strong'}`}
    >
      <span className="grid size-12 shrink-0 place-items-center rounded-2xl border border-line bg-inset text-2xl" aria-hidden="true">{emoji}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-base font-semibold text-fg">{name}</span>
        <span className="block text-sm text-fg-muted">{text}</span>
        {hint && <span className="block text-xs text-fg-subtle">{hint}</span>}
      </span>
      <span className={`grid size-6 shrink-0 place-items-center rounded-full border ${selected ? 'border-fg bg-fg text-bg' : 'border-line-strong'}`} aria-hidden="true">
        {selected && <svg viewBox="0 0 12 12" className="size-3.5"><path d="M2.5 6.2 5 8.6l4.5-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>}
      </span>
    </button>
  )
}

/** The first thing a new student sees: pick a language and a daily goal, then land on the first question. */
export default function Welcome() {
  const { user, applyUser } = useAuth()
  const navigate = useNavigate()
  const [step, setStep] = useState(0)
  const [language, setLanguage] = useState(null)
  const [dailyGoal, setDailyGoal] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  // Once the choices are saved the account no longer needs onboarding; this keeps the page from bouncing to the dashboard before we navigate.
  const leaving = useRef(false)

  if (!user?.needsOnboarding && !leaving.current) return <Navigate to={user?.isAdmin ? '/admin' : '/dashboard'} replace />

  const finish = async (choices) => {
    setBusy(true)
    setError('')
    try {
      const { user: next, start } = await completeOnboarding(choices)
      if (choices.dailyGoal) saveGoal(choices.dailyGoal)
      leaving.current = true
      applyUser(next)
      if (start) navigate(taskPath(start.language, start.slug), { replace: true })
      else navigate(choices.language === 'html' ? '/web-development/html' : '/dashboard', { replace: true })
    } catch (err) {
      leaving.current = false
      setError(getErrorMessage(err, 'Could not save that. Please try again.'))
      setBusy(false)
    }
  }
  const first = user.name?.trim().split(/\s+/)[0] || 'there'
  const picked = LANGUAGES.find((l) => l.id === language)

  return (
    <div className="min-h-screen bg-bg">
      <header className="mx-auto flex h-16 max-w-2xl items-center justify-between px-4">
        <span className="flex items-center gap-2"><img src="/brand-mark.svg" alt="" className="size-7 rounded-lg" /><span className="text-base font-bold tracking-tight text-fg">VirVerse</span></span>
        <button type="button" disabled={busy} onClick={() => finish({})} className="text-[13px] font-medium text-fg-muted transition-colors hover:text-fg disabled:opacity-50">Skip for now</button>
      </header>

      <main className="mx-auto max-w-2xl px-4 pt-6 pb-16 sm:pt-12">
        <div className="mb-6 flex items-center gap-2" role="progressbar" aria-valuemin={1} aria-valuemax={2} aria-valuenow={step + 1} aria-label={`Step ${step + 1} of 2`}>
          {[0, 1].map((i) => <span key={i} className={`h-1.5 flex-1 rounded-full transition-colors ${i <= step ? 'bg-fg' : 'bg-line'}`} />)}
        </div>

        {step === 0 ? (
          <section aria-labelledby="step-language" className="space-y-6">
            <div>
              <h1 id="step-language" className="text-2xl font-semibold tracking-tight text-fg sm:text-3xl">Welcome, {first} <span aria-hidden="true">👋</span></h1>
              <p className="mt-2 text-fg-muted">What do you want to learn first? You can try the others any time.</p>
            </div>
            <div role="radiogroup" aria-label="Language" className="space-y-3">
              {LANGUAGES.map((l) => <Choice key={l.id} selected={language === l.id} onClick={() => setLanguage(l.id)} emoji={l.emoji} name={l.name} text={l.text} />)}
            </div>
            <button type="button" disabled={!language} onClick={() => setStep(1)} className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-cta px-6 text-sm font-medium text-cta-fg transition-colors hover:bg-cta-hover disabled:opacity-40 sm:w-auto">
              Continue <ArrowRight className="size-4" aria-hidden="true" />
            </button>
          </section>
        ) : (
          <section aria-labelledby="step-goal" className="space-y-6">
            <div>
              <h1 id="step-goal" className="text-2xl font-semibold tracking-tight text-fg sm:text-3xl">How much will you practise each day?</h1>
              <p className="mt-2 text-fg-muted">A small daily habit beats a long weekend. You can change this on the Dashboard whenever you like.</p>
            </div>
            <div role="radiogroup" aria-label="Daily goal" className="space-y-3">
              {GOALS.map((g) => <Choice key={g.id} selected={dailyGoal === g.id} onClick={() => setDailyGoal(g.id)} emoji={g.emoji} name={g.name} text={g.text} hint={g.hint} />)}
            </div>
            {error && <p role="alert" className="text-sm text-danger">{error}</p>}
            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center">
              <button type="button" disabled={busy} onClick={() => setStep(0)} className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-line-strong px-6 text-sm font-medium text-fg transition-colors hover:bg-surface-2 disabled:opacity-50">
                <ArrowLeft className="size-4" aria-hidden="true" /> Back
              </button>
              <button type="button" disabled={!dailyGoal || busy} onClick={() => finish({ language, dailyGoal })} className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-cta px-6 text-sm font-medium text-cta-fg transition-colors hover:bg-cta-hover disabled:opacity-40 sm:w-auto">
                {busy ? 'Getting ready…' : picked?.id === 'html' ? 'Start the HTML course' : 'Start my first question'} <ArrowRight className="size-4" aria-hidden="true" />
              </button>
            </div>
          </section>
        )}
      </main>
    </div>
  )
}

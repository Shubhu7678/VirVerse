import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { trackEvent } from '../utils/analytics'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import Icon, { icons } from '../components/Icon'
import { lazy, Suspense } from 'react'
import useReveal from '../hooks/useReveal'
import useLandingMotion from '../hooks/useLandingMotion'
import { PlaygroundVisual, RoadmapVisual, PracticeVisual, ProgressVisual, SandboxVisual, ClassroomVisual } from '../components/FeatureVisuals'
const PathScene = lazy(() => import('../components/PathScene'))
import useCountUp from '../hooks/useCountUp'
import ProductDemo from '../components/ProductDemo'
import './landing.css'

const YEAR = new Date().getFullYear()

const stats = [
  { value: '3', label: 'Languages to learn', detail: 'C, JavaScript, Python' },
  { value: '17', label: 'C topics', detail: 'From Hello World onward' },
  { value: '4', label: 'Learning tracks', detail: 'Including web development' },
  { value: '0', label: 'Setup required', detail: 'Everything runs in the browser' },
]

const stack = ['C', 'JavaScript', 'Python', 'HTML', 'Monaco editor', 'Docker sandbox', 'Instant feedback', 'Progress tracking']

const features = [
  { key: 'play', visual: <PlaygroundVisual />, title: 'Write, run, see it work', text: 'A real editor with instant output for C, JavaScript and Python. No installs, no configuration.', to: '/playground', cta: 'Open the playground' },
  { key: 'road', visual: <RoadmapVisual />, title: 'A roadmap that makes sense', text: 'Ordered topics take you from your first program to advanced ideas, one step at a time.', to: '/tasks', cta: 'Browse C topics' },
  { key: 'practice', visual: <PracticeVisual />, title: 'Graded practice', text: 'Submit against hidden test cases and get a verdict in seconds.', to: '/practice', cta: 'Browse problems' },
  { key: 'progress', visual: <ProgressVisual />, title: 'Progress you can see', text: 'Streaks, solved tasks and a clear next step, always saved to your account.' },
  { key: 'box', visual: <SandboxVisual />, title: 'Sandboxed by default', text: 'Every run is a short-lived, network-isolated container, so experiments never break anything.' },
  { key: 'class', visual: <ClassroomVisual />, title: 'Guided by an admin', text: 'Start free with 10 questions in every language. Your admin unlocks more when you are ready.' },
]

const tracks = [
  { name: 'C Programming', glyph: 'C', tag: '17 topics', text: 'Variables, control flow, arrays, strings and functions.', to: '/tasks', practice: '/practice' },
  { name: 'JavaScript', glyph: 'JS', tag: 'Playground + practice', text: 'Core language fundamentals, functions, arrays and objects.', to: '/javascript', practice: '/javascript/practice' },
  { name: 'Python', glyph: 'Py', tag: 'Playground + practice', text: 'Readable syntax, data structures and problem solving.', to: '/python', practice: '/python/practice' },
  { name: 'Web development', glyph: '</>', tag: 'HTML first', text: 'Learn HTML with guided tasks. CSS and JavaScript are coming soon.', to: '/web-development/html', practice: '/web-development/html-basics' },
]

const steps = [
  { title: 'Pick a track', text: 'Choose C, JavaScript, Python or web development.' },
  { title: 'Learn a topic', text: 'Read a short explanation with examples you can edit.' },
  { title: 'Solve problems', text: 'Run your code, check results, and submit when it passes.' },
  { title: 'Track growth', text: 'See your progress and move on to the next topic.' },
]

const faqs = [
  { q: 'Do I need to install anything?', a: 'No. The editor, compiler and interpreters run for you. Open a playground and start typing.' },
  { q: 'Which languages can I learn?', a: 'C, JavaScript and Python have full tracks and playgrounds. Web development currently covers HTML, with CSS and JavaScript on the way.' },
  { q: 'Is my code safe to run?', a: 'Yes. Code runs in isolated, short-lived containers with networking turned off.' },
  { q: 'What is free, and how do I get more?', a: 'Every account can open the first 10 questions of C, JavaScript and Python. An admin can unlock the full set for a language on your account.' },
  { q: 'Will my progress be saved?', a: 'When you sign in, submissions and completed tasks are saved to your account.' },
]

function StatValue({ value }) {
  const n = useCountUp(parseInt(value, 10), 1100)
  return <>{n}{value.endsWith('+') ? '+' : ''}</>
}

function Heading({ eyebrow, title, sub }) {
  return (
    <div className="lp-heading" data-reveal>
      <p className="lp-eyebrow">{eyebrow}</p>
      <h2>{title}</h2>
      {sub && <p className="lp-sub">{sub}</p>}
    </div>
  )
}

function HeroMock() {
  return (
    <div className="lp-mock" role="img" aria-label="Preview of the VirVerse editor running a C program that prints Hello, VirVerse">
      <div className="lp-mock-bar">
        <span className="lp-dots" aria-hidden="true"><i /><i /><i /></span>
        <span className="lp-mock-title">main.c</span>
        <span className="lp-mock-meta">C11 · GCC</span>
      </div>
      <pre className="lp-code" aria-hidden="true"><code>
        <span className="c-k">#include</span> <span className="c-s">&lt;stdio.h&gt;</span>{'\n\n'}
        <span className="c-t">int</span> <span className="c-f">main</span>() {'{'}{'\n'}
        {'  '}<span className="c-f">printf</span>(<span className="c-s">&quot;Hello, VirVerse!\n&quot;</span>);{'\n'}
        {'  '}<span className="c-k">return</span> 0;{'\n'}
        {'}'}
      </code></pre>
      <div className="lp-mock-run" aria-hidden="true"><span><Icon d={icons.terminal} className="size-4" /> Output</span><b><i /> Exited with code 0</b></div>
      <pre className="lp-out" aria-hidden="true">Hello, VirVerse!</pre>
      <div className="lp-mock-cards" aria-hidden="true">
        <div><small>Solved</small><b>4 / 10</b><span className="lp-bar"><i style={{ width: '40%' }} /></span></div>
        <div><small>Next up</small><b>Input &amp; Output</b><span className="lp-bar"><i style={{ width: '15%' }} /></span></div>
      </div>
    </div>
  )
}

export default function LandingPage() {
  const { user, loading, isAdmin } = useAuth()
  const { theme, toggle } = useTheme()
  const [menuOpen, setMenuOpen] = useState(false)
  const rootRef = useReveal()
  useLandingMotion(rootRef)
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  const destination = user ? (isAdmin ? '/admin' : '/dashboard') : '/signup'
  const ctaLabel = loading ? 'Checking session…' : user ? 'Go to dashboard' : 'Start learning'
  const guard = (event) => { if (loading) event.preventDefault(); else { setMenuOpen(false); if (!user) trackEvent('CTA Click') } }
  const close = () => setMenuOpen(false)

  return (
    <div className="lp" ref={rootRef} id="home">
      <a className="lp-skip" href="#main">Skip to content</a>
      <header className={`lp-header ${scrolled ? 'is-scrolled' : ''}`}>
        <div className="lp-wrap lp-header-in">
          <a className="lp-brand" href="#home" aria-label="VirVerse home"><img src="/brand-mark.png" alt="" /><span>VirVerse</span></a>
          <nav id="lp-nav" className={`lp-nav ${menuOpen ? 'is-open' : ''}`} aria-label="Main navigation">
            <a href="#demo" onClick={close}>See it</a>
            <a href="#features" onClick={close}>Features</a>
            <a href="#tracks" onClick={close}>Tracks</a>
            <a href="#process" onClick={close}>How it works</a>
            <a href="#teams" onClick={close}>Access</a>
            <a href="#faq" onClick={close}>FAQ</a>
            {!user && !loading && <Link className="lp-nav-login" to="/login" onClick={close}>Sign in</Link>}
            <Link to={destination} className="lp-btn lp-btn-primary lp-nav-cta" onClick={guard} aria-disabled={loading}>{ctaLabel}</Link>
          </nav>
          <div className="lp-actions">
            {!user && !loading && <Link className="lp-link lp-hide-sm" to="/login">Sign in</Link>}
            <button type="button" className="lp-icon-btn" onClick={toggle} aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}>
              <Icon d={theme === 'dark' ? icons.sun : icons.moon} className="size-4" />
            </button>
            <Link to={destination} className="lp-btn lp-btn-primary lp-btn-sm lp-hide-sm" onClick={guard} aria-disabled={loading}>{ctaLabel}</Link>
            <button type="button" className="lp-icon-btn lp-menu-btn" aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'} aria-expanded={menuOpen} aria-controls="lp-nav" onClick={() => setMenuOpen((o) => !o)}>
              <Icon d={menuOpen ? icons.close : icons.menu} className="size-5" />
            </button>
          </div>
        </div>
      </header>

      <main id="main">
        <section className="lp-hero">
          <Suspense fallback={null}><PathScene className="lp-scene" scale={0.8} offsetX={0} /></Suspense>
          <div className="lp-wrap lp-hero-in">
            <div className="lp-hero-copy">
              <p className="lp-eyebrow lp-eyebrow-pill" style={{ '--i': 0 }}><span className="lp-pulse" /> Learn C · JavaScript · Python · HTML</p>
              <h1 style={{ '--i': 1 }}>Learn to code by <span className="lp-grad">writing real code.</span></h1>
              <p className="lp-lede" style={{ '--i': 2 }}>VirVerse is an interactive platform with guided roadmaps, practice problems and an in-browser editor, so you build real programming skills step by step.</p>
              <div className="lp-cta-row" style={{ '--i': 3 }}>
                <Link to={destination} className="lp-btn lp-btn-primary" onClick={guard} aria-disabled={loading}>{ctaLabel}</Link>
                <Link to="/playground" className="lp-btn lp-btn-ghost">Try the playground</Link>
              </div>
              <ul className="lp-checks" style={{ '--i': 4 }}>
                <li><Icon d={icons.check} className="size-4" /> No installs</li>
                <li><Icon d={icons.check} className="size-4" /> Instant feedback</li>
                <li><Icon d={icons.check} className="size-4" /> Free to start</li>
              </ul>
            </div>
            <div className="lp-hero-visual"><HeroMock /></div>
          </div>
          <div className="lp-wrap">
            <dl className="lp-stats">
              {stats.map((s) => (
                <div key={s.label}><dt>{s.label}</dt><dd><StatValue value={s.value} /></dd><small>{s.detail}</small></div>
              ))}
            </dl>
          </div>
        </section>

        <section className="lp-marquee" aria-label="What is included">
          <div className="lp-marquee-track" aria-hidden="true">
            {[...stack, ...stack].map((item, i) => <span key={i}>{item}</span>)}
          </div>
          <p className="lp-sr">{stack.join(', ')}</p>
        </section>

        <section className="lp-section lp-alt" id="demo">
          <div className="lp-wrap">
            <Heading eyebrow="See it in action" title="From your first line to a solved question." sub="A quick look at what you get inside: guided lessons, a real editor, instant results and points." />
            <ProductDemo />
          </div>
        </section>

        <section className="lp-section" id="features">
          <div className="lp-wrap">
            <Heading eyebrow="Features" title="Everything you need to learn programming." sub="A focused toolkit that replaces a pile of tutorials, installers and scattered notes." />
            <div className="lp-bento">
              {features.map((f, i) => (
                <article className={`lp-card lp-bento-${f.key}`} key={f.key} data-reveal style={{ transitionDelay: `${i * 60}ms` }}>
                  <div className="lp-bento-visual">{f.visual}</div>
                  <div className="lp-bento-copy">
                    <h3>{f.title}</h3>
                    <p>{f.text}</p>
                    {f.to && <Link className="lp-more" to={f.to}>{f.cta} <Icon d={icons.arrow} className="size-3.5" /></Link>}
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="lp-section lp-alt" id="tracks">
          <div className="lp-wrap">
            <Heading eyebrow="Tracks" title="Pick a language and start building." sub="Every track has topics to read, a playground to experiment in and problems to solve." />
            <ul className="lp-tracklist">
              {tracks.map((t, i) => (
                <li className="lp-trackrow" key={t.name} data-reveal style={{ transitionDelay: `${i * 70}ms` }}>
                  <span className="lp-track-glyph" aria-hidden="true">{t.glyph}</span>
                  <div className="lp-track-main">
                    <div className="lp-track-head">
                      <h3>{t.name}</h3>
                      <span className="lp-badge">{t.tag}</span>
                    </div>
                    <p>{t.text}</p>
                  </div>
                  <div className="lp-track-actions">
                    <Link className="lp-more" to={t.practice}>Practice</Link>
                    <Link className="lp-btn lp-btn-ghost lp-btn-sm" to={t.to} aria-label={`Open ${t.name} topics`}>Topics <Icon d={icons.arrow} className="size-3.5" /></Link>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="lp-section" id="process">
          <div className="lp-wrap">
            <Heading eyebrow="How it works" title="From first line to confident coder." sub="A simple loop that keeps you moving forward." />
            <ol className="lp-steps">
              {steps.map((s, i) => (
                <li key={s.title} data-reveal style={{ transitionDelay: `${i * 120}ms` }}>
                  <span className="lp-step-n">{String(i + 1).padStart(2, '0')}</span>
                  <h3>{s.title}</h3>
                  <p>{s.text}</p>
                </li>
              ))}
            </ol>
            <div className="lp-center" data-reveal><Link to={destination} className="lp-btn lp-btn-primary" onClick={guard} aria-disabled={loading}>{ctaLabel}</Link></div>
          </div>
        </section>

        <section className="lp-section lp-alt" id="teams">
          <div className="lp-wrap lp-split">
            <div data-reveal>
              <p className="lp-eyebrow">Free to start</p>
              <h2>Start with 10 free questions in every language.</h2>
              <p className="lp-sub">Sign up and begin straight away. When you want the full question set for a language, your admin can unlock it for you and follow your progress.</p>
              <ul className="lp-list">
                <li><Icon d={icons.check} className="size-4" /> Create an account in seconds</li>
                <li><Icon d={icons.check} className="size-4" /> Admin unlocks a language at a time</li>
                <li><Icon d={icons.check} className="size-4" /> Your admin can see your progress</li>
              </ul>
            </div>
            <div className="lp-panel" data-reveal aria-hidden="true">
              <div className="lp-panel-row"><b>Your access</b><span className="lp-badge">Sample</span></div>
              <div className="lp-panel-row"><span>C · first 10 questions</span><span className="lp-bar"><i style={{ width: '72%' }} /></span></div>
              <div className="lp-panel-row"><span>JavaScript · first 10 questions</span><span className="lp-bar"><i style={{ width: '38%' }} /></span></div>
              <div className="lp-panel-row"><span>Python · unlocked</span><span className="lp-bar"><i style={{ width: '9%' }} /></span></div>
            </div>
          </div>
        </section>

        <section className="lp-section" id="faq">
          <div className="lp-wrap lp-narrow">
            <Heading eyebrow="FAQ" title="Questions, answered." />
            <div className="lp-faq" data-reveal>
              {faqs.map((f) => (
                <details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>
              ))}
            </div>
          </div>
        </section>

        <section className="lp-wrap">
          <div className="lp-final" data-reveal>
            <h2>Your next skill is one program away.</h2>
            <p>Create a free account and run your first program in under a minute.</p>
            <Link to={destination} className="lp-btn lp-btn-primary" onClick={guard} aria-disabled={loading}>{ctaLabel}</Link>
          </div>
        </section>
      </main>

      <footer className="lp-footer">
        <div className="lp-wrap lp-footer-in">
          <div className="lp-footer-brand">
            <a className="lp-brand" href="#home"><img src="/brand-mark.png" alt="" /><span>VirVerse</span></a>
            <p>Learn C, JavaScript and Python by writing real code in your browser. No setup, no installs.</p>
            <div className="lp-footer-chips" aria-label="Languages">
              <span>C</span><span>JavaScript</span><span>Python</span><span>HTML</span>
            </div>
            <Link to={destination} className="lp-footer-cta" onClick={guard} aria-disabled={loading}>{ctaLabel} <span aria-hidden="true">→</span></Link>
          </div>
          <nav aria-label="Tracks"><h3>Tracks</h3><Link to="/tasks">C programming</Link><Link to="/javascript">JavaScript</Link><Link to="/python">Python</Link><Link to="/web-development/html">Web development</Link></nav>
          <nav aria-label="Tools"><h3>Tools</h3><Link to="/playground">C playground</Link><Link to="/javascript/playground">JavaScript playground</Link><Link to="/python/playground">Python playground</Link><Link to="/practice">Practice problems</Link></nav>
          <nav aria-label="Account"><h3>Account</h3><Link to="/login">Sign in</Link><Link to="/signup">Create account</Link><Link to="/forgot-password">Forgot password</Link><a href="#faq">FAQ</a></nav>
        </div>
        <div className="lp-wrap lp-copy">
          <span>© {YEAR} VirVerse. All rights reserved.</span>
          <span className="lp-copy-tag">Learn by doing. Build with confidence.</span>
          <a href="#home" className="lp-top">Back to top <span aria-hidden="true">↑</span></a>
        </div>
      </footer>
    </div>
  )
}

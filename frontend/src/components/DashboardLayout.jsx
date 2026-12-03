import PlanBadge from '../components/PlanBadge'
import { contestLive as isContestLive } from '../utils/contestClock'
import { Suspense, useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { ChevronDown, CircleHelp, LogOut, Search } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import useChatUnread from '../hooks/useChatUnread'
import usePresence, { reportPage } from '../hooks/usePresence'
import OnlinePeople from './OnlinePeople'
import { useTheme } from '../context/ThemeContext'
import { Logo } from './AuthLayout'
import Icon, { icons } from './Icon'
import Tooltip from './ui/Tooltip'
import Avatar from './ui/Avatar'
import ProductTour from './ProductTour'
import QuickSearch from './QuickSearch'
import ProgressRing from './ui/ProgressRing'
import useAsync from '../hooks/useAsync'
import { fetchOverview } from '../api/tasks'
import { fetchSubmissionActivity } from '../api/execute'
import { getStreak } from '../utils/streak'
import { STUDENT_TOUR, ADMIN_TOUR } from '../data/tourSteps'
import { getPageTour } from '../data/pageTours'
import { LoadingBlock } from './States'
import ErrorBoundary from './ErrorBoundary'
import { prefetchRoute } from '../utils/prefetch'

// One item: Students, Activity log and Emails are tabs inside it (see AdminTabs).
const adminNav = [
  { label: 'Admin', to: '/admin', icon: icons.profile },
]

// JavaScript and Python are namespaced under their own prefix.
const trackChildren = (base) => [
  { label: 'Learn', to: base, end: true },
  { label: 'Quiz zone', to: `${base}/quiz-zone` },
  { label: 'Playground', to: `${base}/playground` },
  { label: 'Completed', to: `${base}/completed` },
]

// One config drives every collapsible section; `match` decides when it auto-opens.
const sections = [
  {
    id: 'c',
    label: 'C programming',
    icon: icons.code,
    match: (p) => p === '/tasks' || p.startsWith('/topics/') || p.startsWith('/quiz-zone') || p === '/playground',
    // The C track keeps its original un-namespaced routes; Completed is a top-level item.
    children: [
      { label: 'Learn', to: '/tasks', end: true },
      { label: 'Quiz zone', to: '/quiz-zone' },
      { label: 'Playground', to: '/playground' },
    ],
  },
  {
    id: 'javascript',
    label: 'JavaScript',
    icon: icons.javascript,
    match: (p) => p === '/javascript' || p.startsWith('/javascript/'),
    children: trackChildren('/javascript'),
  },
  {
    id: 'python',
    label: 'Python',
    icon: icons.terminal,
    match: (p) => p === '/python' || p.startsWith('/python/'),
    children: [
      { label: 'Learn', to: '/python', end: true },
      { label: 'Guide', to: '/python/guide' },
      ...trackChildren('/python').slice(1),
    ],
  },
  {
    id: 'web',
    label: 'Web development',
    icon: icons.globe,
    match: (p) => p.startsWith('/web-development/'),
    children: [
      { label: 'HTML', to: '/web-development/html', end: true },
      { label: 'CSS', soon: true },
      { label: 'JavaScript', soon: true },
    ],
  },
]

const rowBase = 'group relative flex w-full items-center gap-3 rounded-xl px-3 text-[13.5px] font-medium transition-colors'

const itemClass = ({ isActive }) =>
  `${rowBase} h-11 ${isActive ? 'bg-surface-2 text-fg' : 'text-fg-muted hover:bg-surface-2/70 hover:text-fg'}`

// The open page also lights up its stretch of the guide line on the left.
const childClass = ({ isActive }) =>
  `relative flex h-8 items-center rounded-lg pr-3 pl-3 text-[13px] transition-colors before:absolute before:top-1.5 before:bottom-1.5 before:-left-[9px] before:w-px before:rounded-full ${
    isActive ? 'bg-surface-2 font-medium text-fg before:bg-fg' : 'text-fg-muted before:bg-transparent hover:bg-surface-2/70 hover:text-fg'
  }`

// Every row's icon sits in the same small tile, so all the labels start on one line.
const tileClass = (active) =>
  `grid size-8 shrink-0 place-items-center rounded-lg border transition-colors ${active ? 'border-line-strong bg-surface-2 text-fg' : 'border-line text-fg-subtle group-hover:text-fg'}`


function NavItems({ items, close }) {
  const { pathname } = useLocation()
  return items.map((item) => (
    <li key={item.to} data-tour={item.tour}>
      <NavLink to={item.to} end={item.end} className={(state) => itemClass({ isActive: state.isActive || Boolean(item.alsoActive?.includes(pathname)) })} onClick={close} onMouseEnter={() => prefetchRoute(item.to)} onFocus={() => prefetchRoute(item.to)}>
        {({ isActive }) => {
          const active = isActive || Boolean(item.alsoActive?.includes(pathname))
          return (
            <>
              <span className={tileClass(active)}><Icon d={item.icon} className="size-4" /></span>
              <span className="min-w-0 flex-1 truncate">{item.label}</span>
              {item.live && (
                <span className="inline-flex h-5 items-center gap-1 rounded-full bg-danger-soft px-1.5 text-[10px] font-bold tracking-wide text-danger" aria-label="Live now">
                  <span className="size-1.5 animate-pulse rounded-full bg-danger" aria-hidden="true" />LIVE
                </span>
              )}
              {item.badge > 0 && (
                <span className="grid h-5 min-w-5 place-items-center rounded-full bg-cta px-1.5 font-mono text-[11px] font-semibold text-cta-fg tabular-nums" aria-label={`${item.badge >= 10 ? '10 or more' : item.badge} new messages`}>
                  {item.badge >= 10 ? '9+' : item.badge}
                </span>
              )}
            </>
          )
        }}
      </NavLink>
    </li>
  ))
}

function GroupLabel({ children }) {
  return <li className="px-3 pt-6 pb-2 text-xs font-medium text-fg-subtle first:pt-1">{children}</li>
}

// One learning track: name, how far you are, and its pages when opened.
function NavSection({ section, pathname, close, stat }) {
  const active = section.match(pathname)
  // A manual toggle only applies to the page it was made on; navigating re-syncs with the route.
  const [manual, setManual] = useState({ pathname, open: active })
  const open = manual.pathname === pathname ? manual.open : active
  const panelId = `nav-${section.id}`
  const percent = stat?.total ? Math.round((stat.completed / stat.total) * 100) : null

  return (
    <li data-tour={section.id} className="mb-1 last:mb-0">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setManual({ pathname, open: !open })}
        className={`${rowBase} min-h-14 py-2.5 ${active ? 'text-fg' : 'text-fg-muted hover:bg-surface-2/70 hover:text-fg'}`}
      >
        <span className={tileClass(active)}><Icon d={section.icon} className="size-4" /></span>
        <span className="min-w-0 flex-1 text-left">
          <span className="block truncate leading-snug">{section.label}</span>
          {/* How far you are: a thin bar and the count, or "Not started". */}
          {percent === null || stat.completed === 0 ? (
            <span className="mt-1 block text-[11px] leading-none font-normal text-fg-subtle">Not started</span>
          ) : (
            <span className="mt-1 flex items-center gap-2" aria-label={`${stat.completed} of ${stat.total} done`}>
              <span className="h-1 w-14 overflow-hidden rounded-full bg-line" aria-hidden="true">
                <span className={`block h-full rounded-full ${percent === 100 ? 'bg-success' : 'bg-fg-muted'}`} style={{ width: `${percent}%` }} />
              </span>
              <span className="text-[11px] font-normal text-fg-subtle tabular-nums" aria-hidden="true">{stat.completed}/{stat.total}</span>
            </span>
          )}
        </span>
        <ChevronDown className={`size-3.5 shrink-0 text-fg-subtle transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
      <div id={panelId} className={`grid transition-[grid-template-rows] duration-200 ${open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
        <div className="min-h-0 overflow-hidden" inert={!open}>
          <ul className="mt-1 mb-2 ml-[27px] space-y-0.5 border-l border-line pl-2">
            {section.children.map((child) => (
              <li key={child.label}>
                {child.soon ? (
                  <div className="flex h-8 items-center justify-between rounded-lg pr-2 pl-3 text-[13px] text-fg-subtle" aria-disabled="true">
                    {child.label}
                    <span className="rounded-full border border-line px-1.5 py-px text-[11px]">Soon</span>
                  </div>
                ) : (
                  <NavLink to={child.to} end={child.end} className={childClass} onClick={close} onMouseEnter={() => prefetchRoute(child.to)} onFocus={() => prefetchRoute(child.to)}>
                    <span className="truncate">{child.label}</span>
                  </NavLink>
                )}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </li>
  )
}

const isMac = typeof navigator !== 'undefined' && /mac/i.test(navigator.platform)

// You at a glance: a ring of progress to your next level around your photo, plus your streak.
function ProfileCard({ user, isAdmin, streak, close }) {
  const name = user?.name?.trim() || 'Learner'
  const points = user?.points ?? 0
  const level = user?.level ?? 1
  const plain = isAdmin || user?.isDemo
  return (
    <Link
      to="/profile"
      data-tour="profile"
      onClick={close}
      aria-label={`Open your profile, signed in as ${name}`}
      className="mx-3 mt-2 block rounded-2xl border border-line bg-surface-2 p-3 transition-colors hover:border-line-strong"
    >
      <span className="flex items-center gap-3">
        {plain ? (
          <Avatar name={name} src={user?.avatarUrl} className="size-11 text-sm" />
        ) : (
          <ProgressRing percent={points % 100} size={48} stroke={3} label="Progress to your next level">
            <Avatar name={name} src={user?.avatarUrl} className="size-9 text-xs" />
          </ProgressRing>
        )}
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5 text-[14px] font-medium text-fg"><span className="truncate">{name}</span><PlanBadge tier={user?.tier} compact /></span>
          <span className="block truncate text-xs text-fg-subtle">
            {isAdmin ? 'Admin' : user?.isDemo ? 'Demo account' : <>Level <span className="tabular-nums">{level}</span> · <span className="tabular-nums">{points}</span> pts</>}
          </span>
        </span>
      </span>
      {!plain && streak && (
        <span className="mt-3 flex items-center gap-2 border-t border-line pt-2.5 text-xs text-fg-muted">
          <span className={streak.current > 0 ? '' : 'opacity-40 grayscale'} aria-hidden="true">🔥</span>
          {streak.current > 0
            ? <><span className="font-medium text-fg tabular-nums">{streak.current}</span> day streak{streak.atRisk ? ' · submit today to keep it' : ''}</>
            : 'No streak yet. Submit a solution today.'}
        </span>
      )}
    </Link>
  )
}

function Sidebar({ user, logout, isAdmin, close, onSearch, chatUnread = 0, drawer = false }) {
  // 8 PM to 12 AM India time: the contest link says LIVE. Checked once a minute.
  const [contestLive, setContestLive] = useState(() => isContestLive())
  useEffect(() => {
    const id = setInterval(() => setContestLive(isContestLive()), 60000)
    return () => clearInterval(id)
  }, [])
  const { pathname } = useLocation()
  const learner = !isAdmin
  // The same requests the dashboard makes, so they are shared and usually already cached.
  const overview = useAsync(learner ? fetchOverview : () => Promise.resolve(null), learner ? 'overview' : 'sidebar-no-overview')
  const activity = useAsync(learner ? fetchSubmissionActivity : () => Promise.resolve(null), learner ? 'profile-submission-activity' : 'sidebar-no-activity')
  const streak = activity.data ? getStreak(activity.data.asOf, activity.data.activity) : null

  return (
    <nav aria-label="Main" className="flex h-full flex-col bg-surface">
      <div className="flex h-14 shrink-0 items-center pr-3 pl-4">
        <Link to="/dashboard" onClick={close} className="rounded-md" aria-label="VirVerse dashboard">
          <Logo />
        </Link>
        <span className="flex-1" />
        <button
          type="button"
          onClick={() => { close(); onSearch() }}
          aria-label="Search pages"
          title={`Search pages (${isMac ? '⌘' : 'Ctrl'} K)`}
          className="grid size-9 place-items-center rounded-xl border border-line text-fg-muted transition-colors hover:border-line-strong hover:bg-surface-2 hover:text-fg"
        >
          <Search className="size-4" strokeWidth={1.75} aria-hidden="true" />
        </button>
        {drawer && (
          <button
            type="button"
            onClick={close}
            aria-label="Close menu"
            className="ml-2 grid size-9 place-items-center rounded-xl border border-line text-fg-muted transition-colors hover:border-line-strong hover:bg-surface-2 hover:text-fg"
          >
            <Icon d={icons.close} className="size-4" />
          </button>
        )}
      </div>

      <ProfileCard user={user} isAdmin={isAdmin} streak={streak} close={close} />

      <ul className="sidebar-scroll flex-1 space-y-0.5 overflow-y-auto px-3 py-3">
        {isAdmin && (
          <>
            <GroupLabel>Admin</GroupLabel>
            <NavItems items={adminNav} close={close} />
          </>
        )}
        <NavItems items={[{ label: 'Dashboard', to: '/dashboard', icon: icons.dashboard, tour: 'dashboard' }]} close={close} />
        <GroupLabel>Courses</GroupLabel>
        {sections.map((section) => (
          <NavSection key={section.id} section={section} pathname={pathname} close={close} stat={overview.data?.[section.id]} />
        ))}
        <GroupLabel>Community</GroupLabel>
        <NavItems
          items={[
            { label: 'Daily contest', to: '/contest', icon: icons.contest, live: contestLive },
            { label: 'Leaderboard', to: '/leaderboard', icon: icons.leaderboard, tour: 'leaderboard' },
            { label: 'Community chat', to: '/chat', icon: icons.chat, badge: chatUnread },
            // Completed questions live inside this page too (see ProgressTabs), so it stays highlighted there.
            { label: 'Submissions', to: '/submissions', icon: icons.submissions, tour: 'submissions', alsoActive: ['/completed'] },
          ]}
          close={close}
        />
      </ul>

      <div className="shrink-0 border-t border-line p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <ul className="space-y-0.5">
          <NavItems items={[{ label: 'Settings', to: '/settings', icon: icons.settings }]} close={close} />
          <li>
            <button type="button" onClick={logout} className={`${rowBase} h-11 text-fg-muted hover:bg-danger-soft hover:text-danger`}>
              <span className="grid size-8 shrink-0 place-items-center rounded-lg border border-line text-fg-subtle transition-colors group-hover:border-danger/40 group-hover:text-danger">
                <LogOut className="size-4" strokeWidth={1.75} aria-hidden="true" />
              </span>
              <span className="flex-1 text-left">Sign out</span>
            </button>
          </li>
        </ul>
      </div>
    </nav>
  )
}

const iconButton =
  'flex size-10 items-center justify-center rounded-md border border-line bg-transparent sm:size-8 text-fg-muted transition-colors hover:border-line-strong hover:bg-surface-2 hover:text-fg'

export default function DashboardLayout() {
  const { user, logout, isAdmin } = useAuth()
  const chatUnread = useChatUnread(user?.id)
  const presence = usePresence()
  const { theme, toggle } = useTheme()
  const [open, setOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const location = useLocation()

  // Ctrl or Cmd + K opens the page search from anywhere.
  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setSearchOpen((value) => !value)
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  // While the mobile menu is open: Escape closes it and the page behind does not scroll.
  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false) }
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = previous
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  // Each page opens at the top rather than keeping the previous page's scroll offset.
  useEffect(() => { window.scrollTo(0, 0) }, [location.pathname])
  // Lets others see what you are learning ("Solving …"); the server decides what each page is called.
  useEffect(() => { reportPage(location.pathname) }, [location.pathname])
  const [tourOpen, setTourOpen] = useState(false)
  const tourKey = `virvese:tour:${user?.id}`
  // The welcome tour runs once; the ? button explains whichever page is open.
  const [tourSteps, setTourSteps] = useState(isAdmin ? ADMIN_TOUR : STUDENT_TOUR)
  const startWelcomeTour = () => {
    setTourSteps(isAdmin ? ADMIN_TOUR : STUDENT_TOUR)
    setTourOpen(true)
  }
  const startPageTour = () => {
    setTourSteps(getPageTour(location.pathname, isAdmin))
    setTourOpen(true)
  }

  // Show the tour once, the first time someone lands on their home page.
  useEffect(() => {
    // Not for throwaway demo accounts, and not on phones where the sidebar it points at is hidden.
    if (!user || user.isDemo || window.innerWidth < 1024 || !['/dashboard', '/admin'].includes(location.pathname)) return undefined
    try {
      if (localStorage.getItem(tourKey)) return undefined
    } catch {
      return undefined
    }
    const timer = setTimeout(startWelcomeTour, 1500)
    return () => clearTimeout(timer)
  }, [user, location.pathname, tourKey])

  const closeTour = () => {
    setTourOpen(false)
    // Skipping counts as seen too; it can always be replayed from the help button.
    try {
      localStorage.setItem(tourKey, '1')
    } catch {
      /* private mode: the tour may show again next visit */
    }
  }
  const pageItems = [
    ...(isAdmin ? adminNav : []),
    { label: 'Dashboard', to: '/dashboard' },
    ...sections.flatMap((section) => section.children.filter((child) => child.to).map((child) => ({ ...child, label: `${section.label} · ${child.label}` }))),
    { label: 'Completed', to: '/completed' },
    { label: 'Daily contest', to: '/contest' },
    { label: 'Leaderboard', to: '/leaderboard' },
    { label: 'Community chat', to: '/chat' },
    { label: 'Submissions', to: '/submissions' },
    { label: 'Settings', to: '/settings' },
    { label: 'Profile', to: '/profile' },
  ]
  const activeItem = pageItems
    .filter((item) => location.pathname === item.to.split('?')[0] || (item.to !== '/dashboard' && item.to !== '/tasks' && location.pathname.startsWith(`${item.to.split('?')[0]}/`)))
    .sort((a, b) => b.to.length - a.to.length)[0]
  const pageTitle = activeItem?.label ?? 'VirVerse'
  const closeMenu = () => setOpen(false)
  const sidebar = <Sidebar user={user} logout={logout} isAdmin={isAdmin} close={closeMenu} onSearch={() => setSearchOpen(true)} chatUnread={chatUnread} />
  const drawer = <Sidebar user={user} logout={logout} isAdmin={isAdmin} close={closeMenu} onSearch={() => setSearchOpen(true)} chatUnread={chatUnread} drawer />
  const userName = user?.name?.trim() || 'Learner'

  return (
    <div className="dashboard-shell app-glow min-h-screen bg-bg">
      <aside className="dashboard-sidebar fixed inset-y-0 left-0 z-20 hidden w-64 border-r border-line bg-surface">
        {sidebar}
      </aside>

      {open && (
        <div className="dashboard-mobile-nav fixed inset-0 z-50">
          <button className="absolute inset-0" style={{ background: 'var(--overlay)' }} onClick={closeMenu} aria-label="Close navigation" />
          <aside role="dialog" aria-modal="true" aria-label="Navigation" className="animate-pop absolute inset-y-0 left-0 w-[min(19rem,88vw)] border-r border-line shadow-pop">
            {drawer}
          </aside>
        </div>
      )}

      <header className="sticky top-0 z-30 border-b border-line bg-bg/75 backdrop-blur-xl backdrop-saturate-150">
        <div className="flex h-14 items-center gap-3 px-4 sm:px-6 lg:px-8">
          <button onClick={() => setOpen(true)} className={`dashboard-menu-button ${iconButton}`} aria-label="Open menu">
            <Icon d={icons.menu} className="size-4" />
          </button>

          <h1 className="min-w-0 flex-1 truncate text-sm font-medium tracking-tight text-fg">{pageTitle}</h1>

          <OnlinePeople presence={presence} meId={String(user?.id ?? '')} />
          <Tooltip label="What is on this page?">
            <button onClick={startPageTour} className={iconButton} aria-label="Explain this page">
              <CircleHelp className="size-4" strokeWidth={1.75} aria-hidden="true" />
            </button>
          </Tooltip>
          <Tooltip label={theme === 'dark' ? 'Light theme' : 'Dark theme'}>
            <button
              data-tour="theme"
              onClick={toggle}
              className={iconButton}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            >
              <Icon d={theme === 'dark' ? icons.sun : icons.moon} className="size-4" />
            </button>
          </Tooltip>
          <Link to="/profile" aria-label={`Open profile for ${userName}`} className="rounded-full">
            <Avatar name={userName} src={user?.avatarUrl} className="size-8 text-xs" />
          </Link>
        </div>
      </header>

      <ProductTour steps={tourSteps} open={tourOpen} onClose={closeTour} />
      <QuickSearch open={searchOpen} onClose={() => setSearchOpen(false)} items={pageItems} />

      <main key={location.pathname} className="page-enter p-4 sm:p-6 lg:p-8">
        <ErrorBoundary key={location.pathname}>
          <Suspense fallback={<LoadingBlock />}>
            <Outlet />
          </Suspense>
        </ErrorBoundary>
      </main>
    </div>
  )
}

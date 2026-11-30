import { Navigate, NavLink, useParams } from 'react-router-dom'
import AppearanceSection from './settings/AppearanceSection'
import PhotoSection from './settings/PhotoSection'
import AccountSection from './settings/AccountSection'
import NotificationsSection from './settings/NotificationsSection'

// To add a settings section: write a component in pages/settings/ and add one entry here.
// The menu, the address (/settings/<id>) and the page heading all come from this list.
const SECTIONS = [
  { id: 'appearance', label: 'Appearance', emoji: '🎨', hint: 'Themes and colours', title: 'Appearance', description: 'Make VirVerse look the way you like. Pick a theme or mix your own colours.', Component: AppearanceSection },
  { id: 'photo', label: 'Profile photo', emoji: '🖼️', hint: 'Your picture', title: 'Profile photo', description: 'Add a picture so other students can recognise you.', Component: PhotoSection },
  { id: 'notifications', label: 'Notifications', emoji: '🔔', hint: 'Email reminders', title: 'Notifications', description: 'Choose which emails VirVerse sends you.', Component: NotificationsSection },
  { id: 'account', label: 'Account', emoji: '👤', hint: 'Your details', title: 'Account', description: 'The details of the account you are signed in with.', Component: AccountSection },
]

export default function Settings() {
  const { section: sectionId = SECTIONS[0].id } = useParams()
  const active = SECTIONS.find((section) => section.id === sectionId)
  if (!active) return <Navigate to={`/settings/${SECTIONS[0].id}`} replace />
  const { Component } = active

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="flex items-center gap-4">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl sm:size-14 border border-line bg-surface text-2xl sm:text-3xl" aria-hidden="true">⚙️</span>
        <div className="min-w-0">
          <h1 className="text-xl font-semibold tracking-tighter text-fg sm:text-2xl">Settings</h1>
          <p className="mt-0.5 text-sm text-fg-muted">Make VirVerse work the way you like.</p>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[14rem_minmax(0,1fr)] lg:items-start">
        <nav aria-label="Settings sections" className="-mx-4 overflow-x-auto px-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:overflow-visible lg:px-0">
          <ul className="flex w-max gap-2 lg:w-auto lg:flex-col lg:gap-1 lg:rounded-2xl lg:border lg:border-line lg:bg-surface lg:p-2">
            {SECTIONS.map((section) => (
              <li key={section.id}>
                <NavLink
                  to={`/settings/${section.id}`}
                  className={({ isActive }) => `flex items-center gap-3 rounded-full border px-4 py-2 text-[13px] whitespace-nowrap transition-colors lg:rounded-xl lg:border-transparent lg:px-3 lg:py-2.5 ${
                    isActive ? 'border-fg bg-fg font-medium text-bg lg:bg-surface-2 lg:text-fg' : 'border-line bg-surface text-fg-muted hover:border-line-strong hover:text-fg lg:bg-transparent lg:hover:bg-surface-2'
                  }`}
                >
                  <span className="text-base leading-none" aria-hidden="true">{section.emoji}</span>
                  <span className="min-w-0">
                    <span className="block">{section.label}</span>
                    <span className="hidden text-xs font-normal text-fg-subtle lg:block">{section.hint}</span>
                  </span>
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <section aria-labelledby="settings-section-title" className="min-w-0 space-y-5">
          <div>
            <h2 id="settings-section-title" className="text-lg font-semibold tracking-tight text-fg">{active.title}</h2>
            <p className="mt-0.5 text-[13px] text-fg-muted">{active.description}</p>
          </div>
          <Component />
        </section>
      </div>
    </div>
  )
}

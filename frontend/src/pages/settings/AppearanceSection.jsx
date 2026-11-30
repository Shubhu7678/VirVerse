import { useState } from 'react'
import { Check, RotateCcw } from 'lucide-react'
import { useTheme } from '../../context/ThemeContext'
import { useThemeSync } from '../../context/ThemeSyncContext'
import { PRESETS, isHex, textContrast } from '../../utils/palette'

const panel = 'rounded-2xl border border-line bg-surface'
const mono = 'font-mono tabular-nums'

const FIELDS = [
  { key: 'bg', label: 'Background', hint: 'The page behind everything' },
  { key: 'text', label: 'Text', hint: 'Titles and body text' },
  { key: 'accent', label: 'Accent', hint: 'Buttons, progress and highlights' },
]

// One colour: a native picker plus a hex box. Typing only applies once the hex is complete.
function ColorField({ label, hint, value, onChange }) {
  const [draft, setDraft] = useState(null)
  const shown = draft ?? value
  const type = (event) => {
    const next = event.target.value.startsWith('#') ? event.target.value : `#${event.target.value}`
    setDraft(next.slice(0, 7))
    if (isHex(next)) onChange(next.toLowerCase())
  }
  return (
    <div className="flex items-center gap-3 rounded-xl border border-line bg-surface-2 p-3">
      <label className="relative size-11 shrink-0 cursor-pointer overflow-hidden rounded-xl border border-line-strong" style={{ backgroundColor: value }}>
        <span className="sr-only">{label} colour</span>
        <input type="color" value={value} onChange={(e) => onChange(e.target.value.toLowerCase())} className="absolute inset-0 size-full cursor-pointer opacity-0" />
      </label>
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-medium text-fg">{label}</p>
        <p className="truncate text-xs text-fg-subtle">{hint}</p>
      </div>
      <input
        value={shown}
        onChange={type}
        onBlur={() => setDraft(null)}
        spellCheck={false}
        maxLength={7}
        aria-label={`${label} hex code`}
        className={`h-9 w-24 rounded-full border border-line bg-surface px-3 text-center text-[13px] uppercase text-fg outline-none transition-colors hover:border-line-strong focus-visible:border-fg ${mono}`}
      />
    </div>
  )
}

// A small picture of a theme, drawn with the theme's own colours (not the colours you are using now).
function PresetCard({ preset, selected, onSelect }) {
  return (
    <button
      type="button"
      onClick={() => onSelect(preset)}
      aria-pressed={selected}
      className={`group rounded-2xl border p-2 text-left transition-colors ${selected ? 'border-fg bg-surface-2' : 'border-line bg-surface hover:border-line-strong'}`}
    >
      <span className="block rounded-xl p-3" style={{ backgroundColor: preset.bg }} aria-hidden="true">
        <span className="block h-2 w-10 rounded-full" style={{ backgroundColor: preset.text }} />
        <span className="mt-1.5 block h-1.5 w-16 rounded-full opacity-50" style={{ backgroundColor: preset.text }} />
        <span className="mt-3 flex items-center gap-1.5">
          <span className="block h-5 w-12 rounded-full" style={{ backgroundColor: preset.accent }} />
          <span className="block size-5 rounded-full border opacity-60" style={{ borderColor: preset.text }} />
        </span>
      </span>
      <span className="mt-2 flex items-center justify-between gap-2 px-1 pb-0.5">
        <span className="text-[13px] font-medium text-fg"><span aria-hidden="true">{preset.emoji}</span> {preset.name}</span>
        {selected && <Check className="size-4 text-fg" strokeWidth={2.5} aria-label="Selected" />}
      </span>
    </button>
  )
}

export default function AppearanceSection() {
  const { theme, palette, setPalette } = useTheme()
  const { status } = useThemeSync()
  // The colours shown in the pickers: the custom palette, or the plain theme being used now.
  const current = palette ?? (theme === 'dark' ? PRESETS[0] : PRESETS[1])
  const ratio = textContrast(current)
  const readable = ratio >= 4.5

  const choose = (preset) => setPalette({ id: preset.id, bg: preset.bg, text: preset.text, accent: preset.accent })
  const change = (key, value) => setPalette({ id: 'custom', bg: current.bg, text: current.text, accent: current.accent, [key]: value })

  return (
    <div className="space-y-6">
          <section aria-labelledby="themes-heading" className="space-y-3">
            <h2 id="themes-heading" className="text-sm font-medium text-fg">Themes</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
              {PRESETS.map((preset) => (
                <PresetCard
                  key={preset.id}
                  preset={preset}
                  selected={palette ? palette.id === preset.id : preset.id === (theme === 'dark' ? 'midnight' : 'paper')}
                  onSelect={choose}
                />
              ))}
            </div>
          </section>

          <section aria-labelledby="own-heading" className={`space-y-4 p-5 ${panel}`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 id="own-heading" className="text-sm font-medium text-fg">Make your own</h2>
                <p className="mt-0.5 text-[13px] text-fg-muted">Choose three colours. Everything else is worked out from them.</p>
              </div>
              {palette?.id === 'custom' && <span className="rounded-full border border-line-strong px-2.5 py-0.5 text-xs text-fg">Your custom theme</span>}
            </div>

            <div className="space-y-2.5">
              {FIELDS.map(({ key, label, hint }) => (
                <ColorField key={key} label={label} hint={hint} value={current[key]} onChange={(value) => change(key, value)} />
              ))}
            </div>

            <p role="status" className={`rounded-xl border px-3.5 py-2.5 text-[13px] ${readable ? 'border-line bg-surface-2 text-fg-muted' : 'border-warn/40 bg-warn-soft text-warn'}`}>
              {readable
                ? <>✅ Text is easy to read on this background <span className={`text-fg-subtle ${mono}`}>({ratio.toFixed(1)}:1)</span></>
                : <>⚠️ Text may be hard to read on this background <span className={mono}>({ratio.toFixed(1)}:1)</span>. Try a lighter text colour on a dark background, or the other way round.</>}
            </p>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
              <p className="text-xs text-fg-subtle" aria-live="polite">
                {status === 'saving' ? 'Saving to your account…'
                  : status === 'error' ? '⚠️ Could not save to your account. It is still saved on this device, and will try again on your next change.'
                    : status === 'saved' ? '✅ Saved to your account. It follows you to any device.'
                      : 'Saved to your account, so it follows you to any device.'}
                {' '}The sun and moon button in the top bar goes back to the plain light or dark theme.
              </p>
              <button
                type="button"
                onClick={() => setPalette(null)}
                disabled={!palette}
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-surface px-4 text-[13px] font-medium text-fg transition-colors hover:border-line-strong hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <RotateCcw className="size-3.5" aria-hidden="true" /> Reset to default
              </button>
            </div>
          </section>
    </div>
  )
}

import { useEffect, useRef, useState } from 'react'

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID
const SCRIPT_URL = 'https://accounts.google.com/gsi/client'

// Without a client id there is no Google button at all, so the pages work exactly as before.
// eslint-disable-next-line react-refresh/only-export-components
export const googleEnabled = Boolean(CLIENT_ID)

let scriptPromise
function loadGoogleScript() {
  if (window.google?.accounts?.id) return Promise.resolve()
  scriptPromise ??= new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = SCRIPT_URL
    script.async = true
    script.onload = resolve
    script.onerror = () => {
      scriptPromise = undefined
      reject(new Error('Could not load Google sign-in.'))
    }
    document.head.appendChild(script)
  })
  return scriptPromise
}

const LABELS = { signin_with: 'Sign in with Google', signup_with: 'Sign up with Google', continue_with: 'Continue with Google' }

function GoogleLogo() {
  return (
    <svg viewBox="0 0 48 48" className="size-[18px] shrink-0" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  )
}

/**
 * "Continue with Google" in the site's own button style. Google only lets us style its own button in a
 * few fixed ways, so the real Google button is drawn invisibly on top of ours: it still receives the click
 * (and keyboard focus) and does the sign-in, while what people see matches the rest of the page.
 * `onCredential` receives the ID token Google signs for us, which the backend verifies.
 * `text` is one of Google's wordings: signin_with, signup_with, continue_with.
 */
export default function GoogleSignInButton({ onCredential, onError, text = 'continue_with' }) {
  const holder = useRef(null)
  const [ready, setReady] = useState(false)
  // Google calls back long after render, so always use the latest handlers.
  const handlers = useRef({ onCredential, onError })
  useEffect(() => {
    handlers.current = { onCredential, onError }
  })

  useEffect(() => {
    if (!googleEnabled) return undefined
    let active = true
    loadGoogleScript()
      .then(() => {
        if (!active || !holder.current) return
        window.google.accounts.id.initialize({
          client_id: CLIENT_ID,
          callback: ({ credential }) => handlers.current.onCredential?.(credential),
        })
        holder.current.innerHTML = ''
        window.google.accounts.id.renderButton(holder.current, {
          type: 'standard',
          theme: 'outline',
          size: 'large',
          text,
          // Google only accepts a width between 200 and 400 pixels; the overlay is stretched to fit the rest.
          width: Math.min(Math.max(holder.current.offsetWidth, 200), 400),
        })
        setReady(true)
      })
      .catch((error) => active && handlers.current.onError?.(error.message))
    return () => { active = false }
  }, [text])

  if (!googleEnabled) return null
  return (
    <div className="group relative mx-auto w-full max-w-100 focus-within:[&>.au-btn]:border-fg">
      {/* What people see. */}
      <div className={`au-btn au-btn-ghost gap-3 transition-colors group-hover:bg-surface-2 ${ready ? '' : 'opacity-60'}`} aria-hidden="true">
        <GoogleLogo />
        {LABELS[text] ?? LABELS.continue_with}
      </div>
      {/* What actually receives the click: Google's own button, invisible and stretched over ours. */}
      <div
        ref={holder}
        aria-label={LABELS[text] ?? LABELS.continue_with}
        className="absolute inset-0 flex origin-center scale-y-[1.12] items-center justify-center overflow-hidden rounded-full opacity-[0.01]"
      />
    </div>
  )
}

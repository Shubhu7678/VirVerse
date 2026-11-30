import { Copy, ExternalLink } from 'lucide-react'
import { buildPrompt, openChatGpt } from '../../utils/askChatGpt'
import { useToast } from '../ui/Toast'

export const STUCK_AFTER = 2

/**
 * Shown after a few failed tries in a row. One click opens ChatGPT with the question, the student's code and the result
 * already typed in, asking for an explanation a complete beginner can follow.
 */
export default function StuckHelp({ task, code, attempt, fails }) {
  const toast = useToast()
  if (fails < STUCK_AFTER || !task) return null

  const open = async () => {
    await openChatGpt({ task, code, attempt })
    toast.show('Opening ChatGPT. The message is also copied, in case you need to paste it.', { tone: 'info' })
  }
  const copyOnly = async () => {
    try {
      await navigator.clipboard.writeText(buildPrompt({ language: task.language, task, code, attempt }))
      toast.success('Copied. Paste it into any AI chat.')
    } catch { toast.error('Could not copy. Select the text yourself and try again.') }
  }

  return (
    <aside aria-label="Stuck? Get help" className="mb-3 rounded-2xl border border-line-strong bg-surface-2 p-4">
      <p className="flex items-center gap-2 text-sm font-semibold text-fg"><span aria-hidden="true">🤝</span> Still stuck? That is normal when you are learning.</p>
      <p className="mt-1 text-[13px] text-fg-muted">You have tried {fails} times. ChatGPT will show the correct answer and explain what each part of it does, in simple words. We send it your question, your code and the result.</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="button" onClick={open} className="inline-flex h-9 items-center gap-2 rounded-full bg-cta px-4 text-[13px] font-medium text-cta-fg transition-colors hover:bg-cta-hover">
          <ExternalLink className="size-3.5" aria-hidden="true" /> Show me the answer and explain it
        </button>
        <button type="button" onClick={copyOnly} className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[13px] text-fg-muted transition-colors hover:text-fg">
          <Copy className="size-3.5" aria-hidden="true" /> Copy
        </button>
      </div>
      <p className="mt-2 text-[11px] text-fg-subtle">Opens ChatGPT in a new tab. Your code is shared with it only when you click, and ChatGPT may ask you to sign in.</p>
    </aside>
  )
}

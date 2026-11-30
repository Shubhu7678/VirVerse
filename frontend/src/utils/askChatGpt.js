// Builds the message a stuck student sends to ChatGPT: the question, their code and what went wrong,
// asking for the correct solution and a line-by-line explanation a complete beginner can follow. Nothing is sent from our server.

const LANGUAGE = { c: ['C', 'c'], javascript: ['JavaScript', 'javascript'], python: ['Python', 'python'] }
const MAX = { description: 600, code: 1200, detail: 350, sample: 120 }

const clip = (value, limit) => {
  const text = String(value ?? '').trim()
  return text.length > limit ? `${text.slice(0, limit).trimEnd()}\n… (shortened)` : text
}

/** What went wrong in the latest attempt, in a few plain lines. `attempt` is { kind: 'run' | 'submit', run?, submission? }. */
export function describeAttempt(attempt) {
  if (!attempt) return ''
  if (attempt.kind === 'submit' && attempt.submission) {
    const s = attempt.submission
    if (s.status === 'Compilation Error') return `My code does not compile.\nCompiler message:\n${clip(s.compileOutput, MAX.detail)}`
    const failed = (s.results ?? []).find((r) => !r.passed && !r.hidden)
    const lines = [`I submitted it and the result was "${s.status}" (${s.passedCount ?? 0} of ${s.totalCount ?? '?'} tests passed).`]
    if (failed) lines.push(`Failing test: input "${clip(failed.input, MAX.sample)}", expected "${clip(failed.expectedOutput, MAX.sample)}", my program printed "${clip(failed.actualOutput, MAX.sample)}".`)
    else if (s.results?.some((r) => !r.passed)) lines.push('The test that failed is hidden, so I cannot see its input.')
    return lines.join('\n')
  }
  const r = attempt.run
  if (!r) return ''
  if (r.status === 'Compilation Error') return `My code does not compile.\nCompiler message:\n${clip(r.compileOutput, MAX.detail)}`
  const lines = [`When I run it the result is "${r.status}".`]
  if (r.stderr) lines.push(`Error message:\n${clip(r.stderr, MAX.detail)}`)
  else if (r.stdout) lines.push(`It prints:\n${clip(r.stdout, MAX.detail)}`)
  return lines.join('\n')
}

/** The message for ChatGPT: it shows the answer and explains what each part of it does. */
export function buildPrompt({ language = 'c', task, code, attempt }) {
  const [name, fence] = LANGUAGE[language] ?? LANGUAGE.c
  const parts = [
    `I am a complete beginner learning ${name}. I am stuck on a practice question and my code keeps failing.`,
    `Question: ${task.title}\n${clip(task.description, MAX.description)}`,
  ]
  if (task.exampleInput || task.exampleOutput) parts.push(`Example input: ${clip(task.exampleInput || '(none)', MAX.sample)}\nExpected output: ${clip(task.exampleOutput, MAX.sample)}`)
  parts.push(`My code:\n\`\`\`${fence}\n${clip(code, MAX.code)}\n\`\`\``)
  const what = describeAttempt(attempt)
  if (what) parts.push(what)
  parts.push('Please show me the correct solution for this question. Then explain what each part of it does, line by line, in very simple words, as if I have never coded before. Also tell me what was wrong in my code.')
  return parts.join('\n\n')
}

/** The ChatGPT address that opens with the message already typed in. */
export const chatGptUrl = (prompt) => `https://chatgpt.com/?q=${encodeURIComponent(prompt)}`

/** Copies the message (in case ChatGPT does not fill its box in) and opens ChatGPT with it. */
export async function openChatGpt({ task, code, attempt }) {
  const prompt = buildPrompt({ language: task.language, task, code, attempt })
  try { await navigator.clipboard.writeText(prompt) } catch { /* clipboard blocked: the link still carries the message */ }
  window.open(chatGptUrl(prompt), '_blank', 'noopener,noreferrer')
}

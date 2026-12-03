// Quick paste format for an admin writing a day's contest questions:
//
//   Q: Which function prints text in C?
//   - printf *
//   - scanf
//   - main
//   E: printf writes to the screen.      (optional)
//
// A blank line or the next "Q:" starts a new question. The option ending in " *" is the right one.

export function parseQuestions(text) {
  const questions = []
  const errors = []
  let q = null
  const finish = () => {
    if (!q) return
    const n = questions.length + 1
    if (!q.text) errors.push(`Question ${n}: missing the "Q:" line.`)
    else if (q.options.length < 2 || q.options.length > 4) errors.push(`Question ${n}: needs 2 to 4 options.`)
    else if (q.answer < 0) errors.push(`Question ${n}: mark the right option with " *" at the end.`)
    questions.push(q)
    q = null
  }
  for (const raw of String(text ?? '').split('\n')) {
    const line = raw.trim()
    if (!line) { finish(); continue }
    const head = line.match(/^(q|e)\s*[:.)]\s*(.*)$/i)
    if (head && head[1].toLowerCase() === 'q') {
      finish()
      q = { text: head[2].trim(), options: [], answer: -1, explain: '' }
      continue
    }
    q ??= { text: '', options: [], answer: -1, explain: '' }
    if (head) { q.explain = head[2].trim(); continue }
    const option = line.match(/^(?:[-*•]|[a-d][.)])\s+(.*)$/i)
    if (option) {
      let value = option[1].trim()
      if (/\s\*$/.test(value) || value === '*') {
        value = value.replace(/\s*\*$/, '').trim()
        if (q.answer >= 0) errors.push(`Question ${questions.length + 1}: only one option can be marked right.`)
        q.answer = q.options.length
      }
      q.options.push(value)
      continue
    }
    // A line that is not an option continues the question text.
    q.text = q.text ? `${q.text}\n${line}` : line
  }
  finish()
  return { questions, errors }
}

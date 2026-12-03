const SPEC_LABELS = new Set(['input', 'output', 'input format', 'output format'])

/**
 * Splits a description into the task itself and its "Input" / "Output" paragraphs, which the questions write as
 * a paragraph whose first line is just that word. Other paragraphs stay in the task text.
 */
export function splitDescription(text) {
  const body = []
  const specs = []
  for (const para of String(text || '').split(/\n\s*\n/)) {
    const [first, ...rest] = para.split('\n')
    const label = first.trim().replace(/:$/, '')
    if (SPEC_LABELS.has(label.toLowerCase()) && rest.join('').trim()) specs.push({ label, text: rest.join('\n').trim() })
    else if (para.trim()) body.push(para.trim())
  }
  return { body: body.join('\n\n'), specs }
}

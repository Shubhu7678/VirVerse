import assert from 'node:assert/strict'
import { test } from 'node:test'
import { splitDescription } from './splitDescription.js'

test('pulls the Input and Output paragraphs out of the task text', () => {
  const out = splitDescription('Print the text `Learning C` on the first line.\n\nInput\nNo input.\n\nOutput\nTwo lines exactly as described.')
  assert.equal(out.body, 'Print the text `Learning C` on the first line.')
  assert.deepEqual(out.specs, [
    { label: 'Input', text: 'No input.' },
    { label: 'Output', text: 'Two lines exactly as described.' },
  ])
})

test('keeps other paragraphs, including a Hint line, in the task text', () => {
  const out = splitDescription('Read two integers.\n\nHint: use `scanf`.\n\nInput:\nTwo integers.')
  assert.equal(out.body, 'Read two integers.\n\nHint: use `scanf`.')
  assert.deepEqual(out.specs, [{ label: 'Input', text: 'Two integers.' }])
})

test('a lone "Input" word with nothing under it stays text, and empty input is safe', () => {
  assert.deepEqual(splitDescription('Say Input\n\nInput'), { body: 'Say Input\n\nInput', specs: [] })
  assert.deepEqual(splitDescription(undefined), { body: '', specs: [] })
})

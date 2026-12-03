import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseQuestions } from './contestPaste.js'

test('reads questions, options, the right one and an explanation', () => {
  const { questions, errors } = parseQuestions(`Q: Which function prints text in C?
- printf *
- scanf
- main
E: printf writes to the screen.

Q: 2 + 2 in C is?
a) 22
b) 4 *`)
  assert.deepEqual(errors, [])
  assert.deepEqual(questions[0], { text: 'Which function prints text in C?', options: ['printf', 'scanf', 'main'], answer: 0, explain: 'printf writes to the screen.' })
  assert.deepEqual(questions[1], { text: '2 + 2 in C is?', options: ['22', '4'], answer: 1, explain: '' })
})

test('says what is wrong', () => {
  assert.match(parseQuestions('Q: No answer marked\n- a\n- b').errors[0], /mark the right option/)
  assert.match(parseQuestions('Q: One option\n- a *').errors[0], /2 to 4 options/)
  assert.match(parseQuestions('Q: Two right\n- a *\n- b *').errors[0], /only one option/)
  assert.deepEqual(parseQuestions('').questions, [])
})

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildPrompt, chatGptUrl, describeAttempt } from './askChatGpt.js'

const task = { title: 'Sum of Two Integers', description: 'Read two integers and print their sum.', exampleInput: '3 5', exampleOutput: '8' }

test('the message names the question, includes the code and asks for the answer explained line by line', () => {
  const p = buildPrompt({ language: 'c', task, code: 'int main() { return 0; }' })
  assert.match(p, /complete beginner learning C/)
  assert.match(p, /Question: Sum of Two Integers/)
  assert.match(p, /```c\nint main\(\) \{ return 0; \}\n```/)
  assert.match(p, /Example input: 3 5\nExpected output: 8/)
  assert.match(p, /show me the correct solution/i)
  assert.match(p, /what each part of it does, line by line/)
  assert.match(p, /what was wrong in my code/)
  assert.doesNotMatch(p, /hint|Do not give the full solution/i)
})

test('the language is named and fenced for Python too', () => {
  const p = buildPrompt({ language: 'python', task, code: 'print(1)' })
  assert.match(p, /learning Python/)
  assert.match(p, /```python/)
})

test('a compile error, a failing test and a crash are each described', () => {
  assert.match(describeAttempt({ kind: 'run', run: { status: 'Compilation Error', compileOutput: "main.c:3:5: error: expected ';'" } }), /does not compile[\s\S]*expected ';'/)
  const submit = { kind: 'submit', submission: { status: 'Wrong Answer', passedCount: 1, totalCount: 4, results: [{ passed: true }, { passed: false, hidden: false, input: '2 3', expectedOutput: '5', actualOutput: '23' }] } }
  assert.match(describeAttempt(submit), /1 of 4 tests passed[\s\S]*input "2 3", expected "5", my program printed "23"/)
  assert.match(describeAttempt({ kind: 'submit', submission: { status: 'Wrong Answer', results: [{ passed: false, hidden: true }] } }), /hidden/)
  assert.match(describeAttempt({ kind: 'run', run: { status: 'Runtime Error', stderr: 'Segmentation fault' } }), /Segmentation fault/)
  assert.equal(describeAttempt(null), '')
})

test('long code and descriptions are shortened so the link stays a sensible size', () => {
  const long = 'x'.repeat(5000)
  const p = buildPrompt({ language: 'c', task: { ...task, description: long }, code: long })
  assert.ok(p.length < 3200, `prompt is ${p.length} characters`)
  assert.match(p, /\(shortened\)/)
  assert.ok(chatGptUrl(p).length < 12000)
})

test('the link opens ChatGPT with the message in the q parameter', () => {
  const url = chatGptUrl('Hello & welcome?')
  assert.equal(url, 'https://chatgpt.com/?q=Hello%20%26%20welcome%3F')
})

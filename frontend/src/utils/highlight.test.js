import assert from 'node:assert/strict'
import { test } from 'node:test'
import { highlight } from './highlight.js'

const kinds = (code, lang) => highlight(code, lang).filter((p) => p.type).map((p) => `${p.type}:${p.text}`)

test('C: includes, keywords, calls, strings and numbers', () => {
  assert.deepEqual(kinds('#include <stdio.h>\nint main() { printf("Hi // no\\n"); return 0; }', 'c'),
    ['pre:#include <stdio.h>', 'kw:int', 'fn:main', 'fn:printf', 'str:"Hi // no\\n"', 'kw:return', 'num:0'])
})

test('Python: a # comment, not a C include, and triple-quoted strings', () => {
  assert.deepEqual(kinds('# say hi\ndef f(x):\n    return """a\nb"""', 'python'), ['com:# say hi', 'kw:def', 'fn:f', 'kw:return', 'str:"""a\nb"""'])
})

test('the pieces join back to the exact code', () => {
  const code = 'const a = `x ${1}`; // done\nconsole.log(a)\n'
  assert.equal(highlight(code, 'javascript').map((p) => p.text).join(''), code)
  assert.deepEqual(highlight('', 'c'), [])
})

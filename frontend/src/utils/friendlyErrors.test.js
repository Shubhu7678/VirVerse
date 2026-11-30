import assert from 'node:assert/strict'
import { test } from 'node:test'
import { explainCompilerOutput } from './friendlyErrors.js'

const one = (output) => explainCompilerOutput(output)[0]

test('a missing semicolon names the line (gcc and clang wording)', () => {
  assert.match(one("main.c:5:19: error: expected ';' before 'return'").text, /semicolon.*line 5/)
  assert.match(one("main.c:7:25: error: expected ';' after expression").text, /line 7/)
})

test('a missing header names the header to include', () => {
  assert.match(one("main.c:4:5: warning: implicit declaration of function 'printf' [-Wimplicit-function-declaration]").text, /#include <stdio\.h>/)
  assert.match(one("main.c:4:5: error: call to undeclared function 'sqrt'; ISO C99 and later do not support implicit function declarations").text, /<math\.h>/)
  assert.match(one("main.c:4:5: warning: implicit declaration of function 'foo'").text, /check the spelling/i)
})

test('an unknown name is explained with the name in it', () => {
  assert.match(one("main.c:6:5: error: 'total' undeclared (first use in this function)").text, /`total`.*not been created/)
  assert.match(one("main.c:6:5: error: use of undeclared identifier 'count'").text, /`count`/)
})

test('printf placeholders that do not match are explained with the right one', () => {
  const t = one("main.c:5:14: warning: format '%d' expects argument of type 'int', but argument 2 has type 'double' [-Wformat=]").text
  assert.match(t, /expects `int`.*`double`/)
  assert.match(t, /%f/)
  assert.match(one("main.c:5:14: warning: format specifies type 'int' but the argument has type 'char *' [-Wformat]").text, /%s/)
  assert.match(one("main.c:5:5: warning: too many arguments for format [-Wformat-extra-args]").text, /more values/)
  assert.match(one("main.c:5:5: warning: more '%' conversions than data arguments [-Wformat=]").text, /more `%` placeholders/)
})

test('braces, brackets and quotes', () => {
  assert.match(one("main.c:12:1: error: expected declaration or statement at end of input").text, /curly braces/)
  assert.match(one("main.c:3:12: error: missing terminating \" character").text, /closing quote/)
  assert.match(one("main.c:3:12: error: expected ')' before ';' token").text, /closing parenthesis/)
  assert.match(one("main.c:3:5: error: stray '\\342' in program").text, /curly quotes/)
  assert.match(one("main.c:3:9: warning: multi-character character constant [-Wmultichar]").text, /Single quotes/)
})

test('common beginner mistakes: = instead of ==, uninitialized variables, no main', () => {
  assert.match(one("main.c:8:10: warning: suggest parentheses around assignment used as truth value [-Wparentheses]").text, /==/)
  assert.match(one("main.c:8:10: warning: 'x' is used uninitialized [-Wuninitialized]").text, /`x`.*before it has a value/)
  assert.match(one("/usr/bin/ld: main.o: in function `_start': (.text+0x1b): undefined reference to `main'").text, /no `main` function/i)
  assert.match(one("main.c:2:1: warning: return type of 'main' is not 'int'").text, /int main/)
})

test('at most three are shown, unknown messages are skipped, and nothing is shown for empty output', () => {
  const output = [
    "main.c:3:5: error: use of undeclared identifier 'a'",
    "main.c:4:5: error: use of undeclared identifier 'b'",
    "main.c:5:5: error: use of undeclared identifier 'c'",
    "main.c:6:5: error: use of undeclared identifier 'd'",
    "main.c:9:1: error: something no rule knows about",
  ].join('\n')
  const items = explainCompilerOutput(output)
  assert.equal(items.length, 3)
  assert.ok(items.every((i) => i.severity === 'error'))
  assert.deepEqual(explainCompilerOutput(''), [])
  assert.deepEqual(explainCompilerOutput('main.c:1:1: error: totally unknown message'), [])
})

test('real clang wording and linker messages are understood too', () => {
  assert.match(one("main.c:2:5: error: call to undeclared library function 'printf' with type 'int (const char *, ...)'; ISO C99 and later do not support implicit function declarations [-Wimplicit-function-declaration]").text, /#include <stdio\.h>/)
  assert.match(one('Undefined symbols for architecture arm64:\n  "_main", referenced from:\n      <initial-undefines>').text, /no `main` function/i)
  assert.match(one("main.c:3:23: warning: data argument not used by format string [-Wformat-extra-args]").text, /more values/)
})

test('the same unknown name is explained once, and a missing quote beats the vague follow-up error', () => {
  const twice = "main.c:3:5: error: use of undeclared identifier 'total'\nmain.c:4:20: error: use of undeclared identifier 'total'"
  assert.equal(explainCompilerOutput(twice).length, 1)
  const quote = "main.c:3:12: warning: missing terminating '\"' character [-Winvalid-pp-token]\nmain.c:3:12: error: expected expression"
  assert.match(explainCompilerOutput(quote)[0].text, /closing quote/)
  const noise = "main.c:2:5: warning: unused variable 'a' [-Wunused-variable]\nmain.c:3:19: error: expected ';' before 'return'"
  assert.match(explainCompilerOutput(noise)[0].text, /semicolon/)
})

test('harmless notes are dropped while there is a real error, but kept when there is none', () => {
  const both = "main.c:2:5: warning: unused variable 'a' [-Wunused-variable]\nmain.c:3:19: error: expected ';' before 'return'"
  assert.equal(explainCompilerOutput(both).length, 1)
  assert.equal(explainCompilerOutput("main.c:2:5: warning: unused variable 'a' [-Wunused-variable]").length, 1)
})

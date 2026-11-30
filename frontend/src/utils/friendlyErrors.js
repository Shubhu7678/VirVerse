// Turns C compiler messages (gcc and clang) into plain English for beginners.
// The compiler's own text is always still shown below, so nothing is hidden: this only explains it.

const HEADERS = {
  stdio: ['printf', 'scanf', 'puts', 'putchar', 'getchar', 'fgets', 'fopen', 'fclose', 'fprintf', 'sprintf', 'snprintf', 'fscanf', 'fputs', 'getc', 'putc', 'perror'],
  math: ['pow', 'sqrt', 'abs_', 'fabs', 'ceil', 'floor', 'sin', 'cos', 'tan', 'log', 'log10', 'exp', 'round', 'fmod'],
  string: ['strlen', 'strcpy', 'strncpy', 'strcmp', 'strncmp', 'strcat', 'strncat', 'strchr', 'strstr', 'memset', 'memcpy', 'strcspn'],
  stdlib: ['malloc', 'calloc', 'realloc', 'free', 'atoi', 'atof', 'rand', 'srand', 'exit', 'abs', 'qsort', 'system'],
  ctype: ['toupper', 'tolower', 'isalpha', 'isdigit', 'isspace', 'isupper', 'islower', 'isalnum'],
  time: ['time', 'clock'],
}
const headerFor = (fn) => Object.entries(HEADERS).find(([, list]) => list.includes(fn))?.[0]

const TYPE_TO_FORMAT = { int: '%d', 'long int': '%ld', double: '%f', float: '%f', char: '%c', 'char *': '%s', 'const char *': '%s', 'unsigned int': '%u' }

const tick = (s) => `\`${s}\``

// Each rule: test the message, then say what is wrong and what to do. `line` is the line the compiler reported.
const RULES = [
  // ---- punctuation
  { re: /expected ';'(?: after| before| at end)/i, fix: (_m, line) => `A semicolon ${tick(';')} is missing at the end of line ${line}. Every statement in C ends with ${tick(';')}.` },
  { re: /expected '\)'/i, fix: (_m, line) => `A closing parenthesis ${tick(')')} is missing near line ${line}. Every ${tick('(')} needs a matching ${tick(')')}.` },
  { re: /expected '\}'|expected declaration or statement at end of input|expected '\}' at end of input|extraneous closing brace/i, fix: () => `Your curly braces ${tick('{ }')} do not match up. Every ${tick('{')} needs its own ${tick('}')}. Check the end of your code.` },
  { priority: 6, re: /expected expression|expected identifier or '\('/i, fix: (_m, line) => `Something is missing or extra on line ${line}, such as a stray symbol or an unfinished calculation. Read the line slowly from left to right.` },
  { re: /unterminated|missing terminating/i, fix: (_m, line) => `A piece of text on line ${line} is missing its closing quote ${tick('"')}. Text in C goes between two double quotes.` },
  { re: /stray '\\\d+' in program/i, fix: (_m, line) => `There is a strange character on line ${line}. This usually happens when quotes are copied from a website or a chat (curly quotes). Delete them and type the quotes again.` },
  { re: /multi-character character constant|character constant too long/i, fix: (_m, line) => `Single quotes ${tick("' '")} hold exactly one character. For words or sentences on line ${line}, use double quotes ${tick('" "')}.` },
  { re: /missing terminating ' character/i, fix: (_m, line) => `A character on line ${line} is missing its closing single quote ${tick("'")}.` },
  // ---- names
  { once: (m) => m[1] || m[2], re: /(?:'(\w+)' undeclared|use of undeclared identifier '(\w+)')/i, fix: (m, line) => {
    const name = m[1] || m[2]
    return `${tick(name)} on line ${line} has not been created. Check the spelling (capital letters matter), or create it first, for example ${tick(`int ${name};`)}.`
  } },
  { re: /implicit declaration of function '(\w+)'|call to undeclared (?:library )?function '(\w+)'/i, fix: (m, line) => {
    const fn = m[1] || m[2]
    const header = headerFor(fn)
    if (header) return `${tick(`${fn}()`)} on line ${line} needs a header. Add ${tick(`#include <${header}.h>`)} at the very top of your file.`
    return `${tick(`${fn}()`)} on line ${line} is not known. Check the spelling, or write the function above ${tick('main')} before you use it.`
  } },
  { re: /unknown type name '(\w+)'/i, fix: (m, line) => `${tick(m[1])} on line ${line} is not a type the compiler knows. Check the spelling: the common ones are ${tick('int')}, ${tick('float')}, ${tick('double')} and ${tick('char')}.` },
  { re: /redefinition of '(\w+)'|conflicting types for '(\w+)'/i, fix: (m, line) => `${tick(m[1] || m[2])} is created twice (line ${line}). Use a different name, or remove the second ${tick('int')}/${tick('char')} in front of it.` },
  { re: /undefined reference to [`']?(\w+)'?|Undefined symbols[\s\S]*?"_(\w+)", referenced from/i, fix: (m0) => { const m = [m0[0], m0[1] || m0[2]]; return (m[1] === 'main'
    ? `Your program has no ${tick('main')} function. Every C program starts with ${tick('int main() { ... }')}.`
    : `${tick(`${m[1]}()`)} is used but never written. Check its spelling, or add its code.`) } },
  { re: /file not found|no such file or directory/i, fix: (_m, line, raw) => {
    const name = /['"<]?([\w./]+\.h)['">]?/.exec(raw)?.[1]
    return `The file ${name ? tick(name) : 'in your #include'} could not be found${line ? ` (line ${line})` : ''}. Check the spelling, for example ${tick('#include <stdio.h>')}.`
  } },
  // ---- printf / scanf
  { re: /format '%(\w+)' expects argument of type '([^']+)', but argument \d+ has type '([^']+)'|format specifies type '([^']+)' but the argument has type '([^']+)'/i, fix: (m, line) => {
    const want = m[2] || m[4]
    const got = m[3] || m[5]
    const right = TYPE_TO_FORMAT[got.replace(/\s*\*+$/, ' *').trim()] || TYPE_TO_FORMAT[got]
    return `On line ${line} the placeholder does not match the value you gave it. The placeholder expects ${tick(want)} but the value is ${tick(got)}.${right ? ` For that value use ${tick(right)}.` : ''} Placeholders: ${tick('%d')} whole number, ${tick('%f')} decimal, ${tick('%c')} one character, ${tick('%s')} text.`
  } },
  { re: /too many arguments for format|data argument not used by format string/i, fix: (_m, line) => `On line ${line}, ${tick('printf')} gets more values than ${tick('%')} placeholders. Add a placeholder for each value, or remove the extra value.` },
  { re: /more '%' conversions than data arguments|too few arguments for format/i, fix: (_m, line) => `On line ${line}, ${tick('printf')} or ${tick('scanf')} has more ${tick('%')} placeholders than values. Give one value for each placeholder.` },
  { re: /too few arguments to function '?(\w+)'?|too few arguments to function call/i, fix: (m, line) => `${m[1] ? tick(`${m[1]}()`) : 'A function'} on line ${line} is called with too few values. Check how many it needs.` },
  { re: /too many arguments to function '?(\w+)'?|too many arguments to function call/i, fix: (m, line) => `${m[1] ? tick(`${m[1]}()`) : 'A function'} on line ${line} is called with too many values. Check how many it needs.` },
  // ---- logic mistakes the compiler can see
  { re: /lvalue required as left operand of assignment|expression is not assignable/i, fix: (_m, line) => `On line ${line} you are assigning to something that cannot hold a value. ${tick('=')} puts a value into a variable; to compare two values use ${tick('==')}.` },
  { re: /suggest parentheses around assignment used as truth value|using the result of an assignment as a condition/i, fix: (_m, line) => `On line ${line} you wrote ${tick('=')} inside a condition. To compare two values use ${tick('==')}. ${tick('=')} would overwrite the variable.` },
  { re: /subscripted value is neither array nor pointer|array subscript is not an integer/i, fix: (_m, line) => `Square brackets ${tick('[ ]')} on line ${line} only work on arrays, and the number inside must be a whole number.` },
  { re: /assignment to '([^']+)' from '([^']+)'|assignment makes integer from pointer|incompatible integer to pointer|incompatible pointer to integer/i, fix: (_m, line) => `On line ${line} you are putting the wrong kind of value into a variable, such as text into a number. Single characters use ${tick("'a'")}, text uses ${tick('"abc"')}, and a ${tick('char')} cannot hold a whole word.` },
  { re: /return type of 'main' is not 'int'|'main' must return 'int'/i, fix: () => `Write ${tick('int main()')}, and finish it with ${tick('return 0;')}.` },
  { re: /control reaches end of non-void function|non-void function .* should return a value/i, fix: (_m, line) => `The function ending near line ${line} should ${tick('return')} a value on every path. Add a ${tick('return ...;')} at the end.` },
  { re: /'(\w+)' (?:is used|may be used) uninitialized|variable '(\w+)' is uninitialized/i, fix: (m, line) => `${tick(m[1] || m[2])} on line ${line} is used before it has a value. Give it one first, like ${tick(`int ${m[1] || m[2]} = 0;`)}, or read it with ${tick('scanf')}.` },
  { priority: 8, re: /unused variable '(\w+)'/i, fix: (m, line) => `${tick(m[1])} (line ${line}) is created but never used. It is harmless, but you can delete it.` },
  { re: /division by zero/i, fix: (_m, line) => `Line ${line} divides by zero, which crashes a program. Divide by a number that is not 0.` },
  { priority: 8, re: /unused value|statement with no effect|value computed is not used/i, fix: (_m, line) => `Line ${line} calculates something but does not do anything with it. Store the result in a variable or print it.` },
]

const LINE = /^(?:[^\s:][^:]*):(\d+)(?::(\d+))?:\s*(fatal error|error|warning):\s*(.+)$/i
const LINKER = /undefined reference to [`']?(\w+)'?|Undefined symbols for architecture/i

/**
 * Explains compiler output. Returns [{ severity: 'error' | 'warning', line, text }], errors first,
 * at most `max` items. A message with no matching rule is skipped (the raw text is still on screen).
 */
export function explainCompilerOutput(output, { max = 3 } = {}) {
  if (!output) return []
  const text = String(output)
  const items = []
  const seen = new Set()
  const add = (severity, line, rule, m, raw) => {
    const fixed = rule.fix(m, line, raw)
    const key = rule.once ? `once:${rule.once(m)}` : `${severity}:${line}:${fixed}`
    if (!fixed || seen.has(key)) return
    seen.add(key)
    items.push({ severity, line, text: fixed, priority: rule.priority ?? 0, order: items.length })
  }
  for (const raw of text.split('\n')) {
    const m = LINE.exec(raw.trim())
    if (!m) continue
    const rule = RULES.find((r) => r.re.test(m[4]))
    if (rule) add(/warning/i.test(m[3]) ? 'warning' : 'error', Number(m[1]), rule, m[4].match(rule.re), raw)
  }
  // The linker reports a missing function without a line number, sometimes over several lines.
  if (LINKER.test(text)) {
    const rule = RULES.find((r) => /undefined reference/i.test(r.re.source))
    const m = text.match(rule.re)
    if (m) add('error', null, rule, m, text)
  }
  // While there is an error to fix, harmless notes (like an unused variable) only distract.
  const hasError = items.some((i) => i.severity === 'error')
  for (let i = items.length - 1; i >= 0; i -= 1) if (hasError && items[i].priority >= 8) items.splice(i, 1)
  // Specific explanations first, then errors before warnings, then the order the compiler gave them.
  items.sort((a, b) => a.priority - b.priority || (a.severity === b.severity ? 0 : a.severity === 'error' ? -1 : 1) || a.order - b.order)
  return items.slice(0, max).map(({ severity, line, text: t }) => ({ severity, line, text: t }))
}

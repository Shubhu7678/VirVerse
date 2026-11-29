// Does this C program read from standard input? Used to ask for the input before a run,
// instead of letting the program start and wait for values that were never given.

// Removes comments and string / character literals, so `printf("scanf")` or `// scanf` do not count.
function stripNonCode(source) {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/\/\/[^\n]*/g, ' ')
    .replace(/"(?:\\.|[^"\\\n])*"/g, '""')
    .replace(/'(?:\\.|[^'\\\n])*'/g, "''")
}

const C_INPUT_CALLS = [
  /\b(?:scanf|scanf_s|vscanf|gets|gets_s|getchar|getchar_unlocked)\s*\(/,
  // File-style readers only count when they read stdin (sscanf reads a string, not the user).
  /\b(?:fscanf|fgets|fgetc|getc|getline|fread|vfscanf)\s*\([^;]*\bstdin\b/,
  /\bread\s*\(\s*(?:0|STDIN_FILENO)\b/,
]

export function needsInput(code, language = 'c') {
  if (language !== 'c' || typeof code !== 'string') return false
  const source = stripNonCode(code)
  return C_INPUT_CALLS.some((pattern) => pattern.test(source))
}

// "3\n4\n" -> ["3", "4"]. Interior blank lines are kept, the trailing newline is not a line.
export function inputLines(text) {
  if (!text) return []
  const lines = text.replace(/\r\n?/g, '\n').split('\n')
  if (lines.at(-1) === '') lines.pop()
  return lines
}

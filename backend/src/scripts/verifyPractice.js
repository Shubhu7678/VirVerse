// Runs every "predict the output" question for real (gcc for C, Node for JavaScript, Python for Python)
// and checks the stored answer matches. Usage: node src/scripts/verifyPractice.js
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PRACTICE } from '../data/practice/index.js';

const dir = mkdtempSync(join(tmpdir(), 'practice-'));
let bad = 0;
let checked = 0;

function runC(q, file) {
  const full = q.code.includes('main(') ? q.code : `#include <stdio.h>\nint main(void) {\n${q.code}\nreturn 0;\n}`;
  writeFileSync(`${file}.c`, full);
  execFileSync('gcc', ['-Wall', '-o', file, `${file}.c`], { stdio: 'pipe' });
  return execFileSync(file, { encoding: 'utf8', cwd: dir });
}
function runJs(q, file) {
  writeFileSync(`${file}.js`, q.code);
  return execFileSync('node', [`${file}.js`], { encoding: 'utf8', cwd: dir, stdio: 'pipe' });
}
function runPython(q, file) {
  writeFileSync(`${file}.py`, q.code);
  return execFileSync('python3', [`${file}.py`], { encoding: 'utf8', cwd: dir, stdio: 'pipe' });
}
const RUNNERS = { c: runC, javascript: runJs, python: runPython };

for (const [language, bank] of Object.entries(PRACTICE)) {
  for (const q of bank.questions.filter((x) => x.type === 'output')) {
    checked++;
    try {
      const out = RUNNERS[language](q, join(dir, `${language}-${q.id}`));
      if (out.trim() !== q.answer.trim()) { bad++; console.log(`MISMATCH ${language}/${q.id}: expected ${JSON.stringify(q.answer)} got ${JSON.stringify(out)}`) }
    } catch (err) { bad++; console.log(`FAILED ${language}/${q.id}: ${err.stderr || err.message}`) }
  }
}
console.log(bad ? `${bad} problem(s) out of ${checked}` : `All ${checked} output questions match real output.`);
process.exit(bad ? 1 : 0);

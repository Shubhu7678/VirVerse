// Small builders shared by the Quiz Zone question files.
export const mcq = (prompt, options, answer, explain, code) => ({ type: 'mcq', prompt, options, answer, explain, code });
export const tf = (prompt, answer, explain, code) => ({ type: 'tf', prompt, answer, explain, code });
// `accept` lists every answer that counts. Spaces are ignored when checking.
export const blank = (prompt, code, accept, explain) => ({ type: 'blank', prompt, code, accept, explain });
export const output = (code, answer, explain) => ({ type: 'output', prompt: 'What does this program print?', code, answer, explain });


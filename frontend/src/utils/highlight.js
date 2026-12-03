// A small, safe code colouriser for read-only code (the Solutions tab). It splits code into
// { text, type } pieces; type is one of kw, str, num, com, fn, pre or '' for plain text.

const KEYWORDS = {
  c: 'auto break case char const continue default do double else enum extern float for goto if inline int long register return short signed sizeof static struct switch typedef union unsigned void volatile while bool true false NULL',
  javascript: 'async await break case catch class const continue debugger default delete do else export extends false finally for function if import in instanceof let new null of return static super switch this throw true try typeof undefined var void while yield',
  python: 'and as assert async await break class continue def del elif else except False finally for from global if import in is lambda None nonlocal not or pass raise return True try while with yield',
}

const PATTERNS = {
  c: [['pre', /^[ \t]*#[ \t]*\w+[^\n]*/m], ['com', /\/\/[^\n]*|\/\*[\s\S]*?\*\//], ['str', /"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'/]],
  javascript: [['com', /\/\/[^\n]*|\/\*[\s\S]*?\*\//], ['str', /"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`/]],
  python: [['com', /#[^\n]*/], ['str', /"""[\s\S]*?"""|'''[\s\S]*?'''|[rbfRBF]{0,2}"(?:\\.|[^"\\\n])*"|[rbfRBF]{0,2}'(?:\\.|[^'\\\n])*'/]],
}
const SHARED = [['num', /\b\d+(?:\.\d+)?\b/], ['word', /[A-Za-z_]\w*/]]

const compiled = {}
function scanner(language) {
  if (!compiled[language]) {
    const parts = [...(PATTERNS[language] ?? PATTERNS.c), ...SHARED]
    compiled[language] = {
      types: parts.map(([type]) => type),
      re: new RegExp(parts.map(([, re]) => `(${re.source})`).join('|'), 'gm'),
      keywords: new Set((KEYWORDS[language] ?? KEYWORDS.c).split(' ')),
    }
  }
  return compiled[language]
}

export function highlight(code, language = 'c') {
  const text = String(code ?? '')
  const { types, re, keywords } = scanner(language)
  const out = []
  const push = (piece, type) => {
    if (!piece) return
    const last = out[out.length - 1]
    if (last && last.type === type) last.text += piece
    else out.push({ text: piece, type })
  }
  let at = 0
  re.lastIndex = 0
  for (let m = re.exec(text); m; m = re.exec(text)) {
    if (m[0] === '') { re.lastIndex += 1; continue }
    push(text.slice(at, m.index), '')
    let type = types[m.slice(1).findIndex((g) => g !== undefined)]
    if (type === 'word') type = keywords.has(m[0]) ? 'kw' : /^\s*\(/.test(text.slice(re.lastIndex)) ? 'fn' : ''
    push(m[0], type)
    at = re.lastIndex
  }
  push(text.slice(at), '')
  return out
}

// Per-language details for the Quiz Zone pages.
export const PRACTICE_LANGUAGES = {
  c: { label: 'C', prefix: '', file: 'main.c' },
  javascript: { label: 'JavaScript', prefix: '/javascript', file: 'script.js' },
  python: { label: 'Python', prefix: '/python', file: 'main.py' },
}

// Where a language's Quiz Zone lives, optionally pointing at one section.
export const zonePath = (language, section) => `${PRACTICE_LANGUAGES[language].prefix}/quiz-zone${section ? `/${section}` : ''}`

// An emoji for each topic, matched on the topic's slug so it works for C, JavaScript and Python.
const RULES = [
  [/basics|hello/, '👋'],
  [/variables/, '📦'],
  [/input-output/, '⌨️'],
  [/numbers|operators/, '➕'],
  [/if-else|logic/, '🔀'],
  [/switch/, '🎛️'],
  [/for-loops/, '🔁'],
  [/while/, '🔄'],
  [/patterns/, '🧩'],
  [/arrays-2d/, '🧮'],
  [/loops/, '🔁'],
  [/arrays|lists/, '📚'],
  [/strings-functions/, '🛠️'],
  [/strings/, '🔤'],
  [/functions/, '🛠️'],
  [/recursion/, '♾️'],
  [/pointers/, '👉'],
  [/structures/, '🏗️'],
  [/file/, '📁'],
]

export function topicEmoji(slug) {
  return RULES.find(([pattern]) => pattern.test(slug))?.[1] ?? '📘'
}

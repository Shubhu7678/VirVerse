// A title for every level, so "Level 4" feels like something to be proud of.
const TITLES = [['🌱', 'Rookie'], ['🧭', 'Explorer'], ['💻', 'Coder'], ['🛠️', 'Builder'], ['⚡', 'Hacker'], ['🧙', 'Wizard'], ['🏆', 'Legend']]
export const titleOf = (level) => TITLES[Math.min(Math.max(level - 1, 0), TITLES.length - 1)]
export const MEDALS = { 1: '🥇', 2: '🥈', 3: '🥉' }

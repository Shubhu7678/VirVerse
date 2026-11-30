// Picks the next questions after one is solved: the same topic and level first, then slightly harder ones,
// then the next topic. It only uses what we already know (topic, difficulty and order), so it is fast and predictable.

const LEVEL = { Easy: 0, Medium: 1, Hard: 2 };

/** How well a candidate follows on from the solved question. Higher is better. */
export function score(task, candidate) {
  const sameTopic = candidate.category === task.category;
  const step = (LEVEL[candidate.difficulty] ?? 0) - (LEVEL[task.difficulty] ?? 0);
  let points = sameTopic ? 100 : 0;
  points += { 0: 30, 1: 25, 2: 5, '-1': 10, '-2': 0 }[step] ?? 0;
  if (candidate.order > task.order) points += 15; // carry on forward through the topic
  // Closer in the curriculum is better, so it feels like the natural next step.
  points -= Math.min(Math.abs(candidate.order - task.order) / 20, 20);
  return points;
}

export function reasonFor(task, candidate) {
  if (candidate.category !== task.category) return 'Moves on to the next topic';
  const step = (LEVEL[candidate.difficulty] ?? 0) - (LEVEL[task.difficulty] ?? 0);
  if (step > 0) return 'Same topic, a little harder';
  if (step < 0) return 'Same topic, an easier warm-up';
  return 'Same topic, same level';
}

/**
 * `candidates`: nearby questions { slug, title, category, difficulty, order, language }.
 * `solved`: a Set of question ids (as strings) the student has solved. `canOpen(candidate)` says if they may open it.
 */
export function recommend({ task, candidates, solved, canOpen = () => true, limit = 3 }) {
  return candidates
    .filter((c) => String(c._id) !== String(task._id) && !solved.has(String(c._id)) && canOpen(c))
    .map((c) => ({ c, s: score(task, c) }))
    .sort((a, b) => b.s - a.s || a.c.order - b.c.order)
    .slice(0, limit)
    .map(({ c }) => ({ slug: c.slug, title: c.title, difficulty: c.difficulty, category: c.category, language: c.language ?? 'c', reason: reasonFor(task, c) }));
}

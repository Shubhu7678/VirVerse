import api from './client'

// Full question list for a language. Only the practice pages need this.
export const fetchTasks = (language = 'c') => api.get('/tasks', { params: { language } }).then((r) => r.data)
// One page of a language's questions. Search, filters and sort run on the server; the response
// has { tasks, page, limit, total (filtered), categories, stats (whole list), continueTask }.
export const fetchTaskPage = (language = 'c', { page = 1, limit = 12, search, difficulty, status, topic, sort } = {}) =>
  api.get('/tasks', {
    params: {
      language, page, limit,
      ...(search && { search }), ...(difficulty && { difficulty }), ...(status && { status }),
      ...(topic && { topic }), ...(sort && sort !== 'order' && { sort }),
    },
  }).then((r) => r.data)
// Counts, categories and "continue" only: no question list. Optionally resolves `resumeSlug`.
export const fetchTaskSummary = (language = 'c', resumeSlug) =>
  api.get('/tasks', { params: { language, summary: true, ...(resumeSlug && { resumeSlug }) } }).then((r) => r.data)
// Categories plus just one topic's questions.
export const fetchTopicTasks = (language = 'c', category) =>
  api.get('/tasks', { params: { language, category } }).then((r) => r.data)
// Who else is learning a topic: solver counts per question, top learners and the latest solves.
export const fetchTopicSocial = (language = 'c', category) =>
  api.get('/tasks/social', { params: { language, category } }).then((r) => r.data)
// Progress counts for every language in one call.
export const fetchOverview = () => api.get('/tasks/overview').then((r) => r.data)
export const fetchTask = (slug) => api.get(`/tasks/${slug}`).then((r) => r.data.task)
export const fetchTaskSolution = (slug) => api.get(`/tasks/${slug}/solution`).then((r) => r.data)
// Questions to try after this one: [{ slug, title, difficulty, category, language, reason }].
export const fetchSimilarTasks = (slug) => api.get(`/tasks/${slug}/similar`).then((r) => r.data.recommendations)
// How other learners solved a question: { locked, count, faces } before you solve it, else { locked: false, count, mine, solutions }.
export const fetchSolutions = (slug, sort = 'liked') => api.get(`/tasks/${slug}/solutions`, { params: { sort } }).then((r) => r.data)
// Likes or unlikes someone's solution: { liked, likes }.
export const likeSolution = (slug, id) => api.post(`/tasks/${slug}/solutions/${id}/like`).then((r) => r.data)

import api from './client'

// The daily contest (8 PM to 12 AM India time). See the contest controller.
export const fetchContestToday = () => api.get('/contest/today').then((r) => r.data)
export const startContest = () => api.post('/contest/start').then((r) => r.data)
// The question on screen now: { index, total, text, options, deadline, now } or { done, entry }.
export const nextContestQuestion = () => api.post('/contest/next').then((r) => r.data)
// `choice: null` when the minute ran out.
export const answerContest = (index, choice) => api.post('/contest/answer', { index, choice }).then((r) => r.data)
export const fetchContestBoard = (params = {}) => api.get('/contest/leaderboard', { params }).then((r) => r.data)
// Past contests, newest first: { contests: [{ number, date, topic, players, winner, me }], page, pages, total }.
export const fetchContestHistory = (page = 1) => api.get('/contest/history', { params: { page } }).then((r) => r.data)
// One past contest's questions with answers, and your run: { number, date, topic, questions, entry }.
export const fetchPastContest = (date) => api.get(`/contest/day/${date}`).then((r) => r.data)

// Admin: each day's questions.
export const fetchContestDays = () => api.get('/admin/contest/days').then((r) => r.data)
export const fetchContestDay = (date) => api.get(`/admin/contest/days/${date}`).then((r) => r.data)
export const saveContestDay = (date, questions) => api.put(`/admin/contest/days/${date}`, { questions }).then((r) => r.data)
// Picks a fresh random 15 from the bank for a day nobody has played yet.
// `topic`: 'mixed' (5 of each), or 'C', 'Python' or 'JavaScript' for all 15 from one language.
export const shuffleContestDay = (date, topic = 'mixed') => api.post(`/admin/contest/days/${date}/shuffle`, { topic }).then((r) => r.data)
// Fresh random questions for today and the next `days - 1` days, all from `topic`. Played days are skipped.
export const planContestDays = (topic, days) => api.post('/admin/contest/plan', { topic, days }).then((r) => r.data)
export const deleteContestDay = (date) => api.delete(`/admin/contest/days/${date}`).then((r) => r.data)

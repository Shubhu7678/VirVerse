import api from './client'

export const fetchPracticeOverview = (language = 'c') => api.get(`/practice/${language}`).then((r) => r.data)
export const fetchPracticeSection = (language, section) => api.get(`/practice/${language}/sections/${section}`).then((r) => r.data)
export const answerPractice = (language, id, answer) => api.post(`/practice/${language}/questions/${id}/answer`, { answer }).then((r) => r.data)
export const revealPractice = (language, id) => api.post(`/practice/${language}/questions/${id}/reveal`).then((r) => r.data)

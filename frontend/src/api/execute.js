import { clearAsyncCache } from '../hooks/useAsync'
import api from './client'

export const runCode = ({ code, stdin, language = 'c' }) =>
  api.post('/execute', { code, stdin, language }, { timeout: 60000 }).then((r) => r.data)

export const submitSolution = ({ taskSlug, code, assignmentId }) =>
  api.post('/submissions', { taskSlug, code, ...(assignmentId ? { assignmentId } : {}) }, { timeout: 90000 }).then((r) => {
    clearAsyncCache() // progress, recent submissions and activity are now out of date
    return r.data.submission
  })

export const fetchSubmissions = (limit) =>
  api.get('/submissions', limit ? { params: { limit } } : undefined).then((r) => r.data.submissions)

// One page of submissions, newest first: { submissions, page, limit, total }.
export const fetchSubmissionPage = ({ page = 1, limit = 15 } = {}) =>
  api.get('/submissions', { params: { page, limit } }).then((r) => r.data)

// The last year of activity, or one calendar year with `year`.
export const fetchSubmissionActivity = (year) => api.get('/submissions/activity', { params: year ? { year } : {} }).then((r) => r.data)


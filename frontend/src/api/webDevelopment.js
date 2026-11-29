import api from './client'

// Done / not done for every task, without the saved code. { progress, reward }: `reward` is set when this request paid out points.
export async function fetchHtmlProgress() {
  const { data } = await api.get('/web-development/html/progress')
  return data
}

// One task's saved progress including its code ({ progress }, null when nothing is saved yet).
export async function fetchHtmlTaskProgress(taskId) {
  const { data } = await api.get(`/web-development/html/progress/${taskId}`)
  return data
}

export async function saveHtmlProgress(taskId, progress) {
  const { data } = await api.put(`/web-development/html/progress/${taskId}`, progress)
  return data
}

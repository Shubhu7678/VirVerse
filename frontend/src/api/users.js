import api from './client'

// { profile, asOf, activity: [{ date, count: 1 }] }. Activity only says which days were active.
export const fetchPublicProfile = (id) => api.get(`/users/${id}`).then((r) => r.data)

import api from './client'

// Turn the shareable profile on or off; returns the updated account (with `shareSlug`).
export const setSharing = (enabled) => api.put('/auth/share', { enabled }).then((r) => r.data.shareSlug)
// Public: no sign-in needed. Returns { asOf, activity, profile }.
export const fetchSharedProfile = (slug) => api.get(`/public/profile/${slug}`).then((r) => r.data)

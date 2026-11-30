import api from './client'

// Saves settings to the account. `patch` holds only what changed, e.g. { palette }.
export const savePreferences = (patch) => api.put('/auth/preferences', patch).then((r) => r.data.user)

// Turns the streak reminder emails on or off; returns the updated account.
export const saveNotifications = (streakReminders) => api.put('/auth/notifications', { streakReminders }).then((r) => r.data.user)

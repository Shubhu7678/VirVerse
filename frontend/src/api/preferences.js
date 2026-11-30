import api from './client'

// Saves settings to the account. `patch` holds only what changed, e.g. { palette }.
export const savePreferences = (patch) => api.put('/auth/preferences', patch).then((r) => r.data.user)

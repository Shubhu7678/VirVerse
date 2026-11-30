import api from './client'

// Saves the first-run choices. Returns { user, start: { language, slug, title } | null, language }.
export const completeOnboarding = ({ language = null, dailyGoal = null } = {}) => api.post('/auth/onboarding', { language, dailyGoal }).then((r) => r.data)

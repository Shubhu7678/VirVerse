import api from './client'

const MAX_BYTES = 2 * 1024 * 1024
export const AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp']
export const AVATAR_MAX_MB = 2

// Three steps: ask our server for permission, send the file straight to Cloudinary, then tell our server it is there
// (which checks the real size). Returns the updated account.
export async function uploadAvatar(file) {
  if (!AVATAR_TYPES.includes(file.type)) throw new Error('Choose a JPG, PNG or WebP photo.')
  if (file.size > MAX_BYTES) throw new Error(`Photos can be up to ${AVATAR_MAX_MB} MB.`)

  const { cloudName, apiKey, timestamp, publicId, allowedFormats, signature } = await api.post('/auth/avatar/signature').then((r) => r.data)
  const form = new FormData()
  form.append('file', file)
  form.append('api_key', apiKey)
  form.append('timestamp', timestamp)
  form.append('signature', signature)
  form.append('public_id', publicId)
  form.append('allowed_formats', allowedFormats)
  const response = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, { method: 'POST', body: form })
  const result = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(result.error?.message || 'The photo could not be uploaded')

  return api.post('/auth/avatar', { publicId: result.public_id }).then((r) => r.data.user)
}

// `publicId` of one of your photos, or null to go back to the initials avatar.
export const selectAvatar = (publicId) => api.put('/auth/avatar', { publicId }).then((r) => r.data.user)

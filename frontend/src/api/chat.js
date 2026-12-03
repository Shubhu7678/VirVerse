import api from './client'

// `after` and `known` let the server send only what is new; see the chat controller.
export const fetchChat = (after, known, rev) => api.get('/chat', { params: after ? { after, known, rev } : {} }).then((r) => r.data)
export const reactToMessage = (id, emoji) => api.post(`/chat/${id}/react`, { emoji }).then((r) => r.data)
export const sendChat = (text, channel, image) => api.post('/chat', { text, channel, ...(image && { image }) }).then((r) => r.data.message)
export const deleteChatMessage = (id) => api.delete(`/chat/${id}`).then((r) => r.data)
export const muteChatUser = (userId, minutes = 60) => api.post(`/chat/mute/${userId}`, { minutes }).then((r) => r.data)
export const fetchPresence = () => api.get('/chat/presence').then((r) => r.data)
// Says which page this tab is on (the server turns it into "Solving …") and returns who is online.
export const reportPresence = (path) => api.post('/chat/presence', { path }).then((r) => r.data)

// Admin-only. Our server signs the request; the file then goes straight from the browser to Cloudinary.
export async function uploadChatImage(file) {
  const { cloudName, apiKey, timestamp, folder, allowedFormats, signature } = await api.post('/chat/upload-signature').then((r) => r.data)
  const form = new FormData()
  form.append('file', file)
  form.append('api_key', apiKey)
  form.append('timestamp', timestamp)
  form.append('signature', signature)
  form.append('folder', folder)
  form.append('allowed_formats', allowedFormats)
  const response = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, { method: 'POST', body: form })
  const result = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(result.error?.message || 'The image could not be uploaded')
  return { url: result.secure_url, publicId: result.public_id }
}

// Cloudinary resizes and picks the best format on delivery, so a big original never reaches the chat.
export const chatImageSrc = (url) => url.replace('/image/upload/', '/image/upload/f_auto,q_auto,w_800/')
export const fetchUnread = (since) => api.get('/chat/unread', { params: { since } }).then((r) => r.data.count)

// Cloudinary crops and resizes on delivery, so a 2 MB photo never reaches a 32 px avatar.
export function avatarImage(url, size = 160) {
  return url.replace('/image/upload/', `/image/upload/f_auto,q_auto,w_${size},h_${size},c_fill,g_face/`)
}

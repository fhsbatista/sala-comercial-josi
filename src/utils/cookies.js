/**
 * @param {string} name
 * @returns {string|null}
 */
export function lerCookie(name) {
  if (typeof document === 'undefined') return null
  const prefix = `${encodeURIComponent(name)}=`
  const parts = document.cookie.split(';')
  for (const part of parts) {
    const trimmed = part.trim()
    if (trimmed.startsWith(prefix)) {
      return decodeURIComponent(trimmed.slice(prefix.length))
    }
  }
  return null
}

/**
 * @param {string} name
 * @param {string} value
 * @param {{ maxAgeSeconds?: number, path?: string }} [options]
 */
export function gravarCookie(name, value, options = {}) {
  if (typeof document === 'undefined') return
  const maxAge = options.maxAgeSeconds ?? 60 * 60 * 24 * 365
  const path = options.path ?? '/'
  document.cookie = [
    `${encodeURIComponent(name)}=${encodeURIComponent(value)}`,
    `Max-Age=${maxAge}`,
    `Path=${path}`,
    'SameSite=Lax',
  ].join('; ')
}

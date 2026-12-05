const apiBase = (import.meta.env.VITE_API_URL ?? '/api/v1').replace(/\/$/, '')
export function mediaUrl(path?: string) {
  return path?.startsWith('/api/v1/cdn/') ? apiBase + path.slice('/api/v1'.length) : path
}

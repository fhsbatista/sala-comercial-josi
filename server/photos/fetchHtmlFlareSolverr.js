const DEFAULT_ENDPOINT = 'http://127.0.0.1:8191/v1'

/**
 * @param {string} url
 * @param {{ endpoint?: string, maxTimeout?: number }} [options]
 */
export async function fetchListingHtmlFlareSolverr(
  url,
  { endpoint = process.env.FLARESOLVERR_URL ?? DEFAULT_ENDPOINT, maxTimeout = 120_000 } = {},
) {
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      cmd: 'request.get',
      url,
      maxTimeout,
    }),
  })

  if (!res.ok) {
    throw new Error(`FlareSolverr HTTP ${res.status}`)
  }

  const payload = await res.json()
  if (payload.status !== 'ok' || !payload.solution?.response) {
    throw new Error(payload.message ?? 'FlareSolverr sem resposta')
  }

  const html = payload.solution.response
  if (/just a moment|um momento/i.test(html)) {
    throw new Error('Cloudflare challenge')
  }

  return html
}
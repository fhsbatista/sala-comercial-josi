const MAP_RETURN_KEY = 'sala-comercial.mapReturn.v1'

/** @typedef {{ propertyId: number, viewMode: 'mapa', scrollY?: number, anchorY?: number }} MapReturnState */

function readResultsAnchorY() {
  const el = document.querySelector('.results')
  if (!el) return undefined
  return Math.max(0, el.getBoundingClientRect().top + window.scrollY - 12)
}

/**
 * @param {{ propertyId: number, scrollY?: number, anchorY?: number, preserveScroll?: boolean }} payload
 */
export function saveMapReturnState({ propertyId, scrollY, anchorY, preserveScroll = false }) {
  const existing = loadMapReturnState()
  const resolvedScrollY = preserveScroll && existing?.scrollY != null
    ? existing.scrollY
    : (scrollY ?? window.scrollY)
  const resolvedAnchorY = preserveScroll && existing?.anchorY != null
    ? existing.anchorY
    : (anchorY ?? readResultsAnchorY())

  /** @type {MapReturnState} */
  const state = {
    propertyId: Number(propertyId),
    viewMode: 'mapa',
    scrollY: Math.max(0, Number(resolvedScrollY) || 0),
    anchorY: resolvedAnchorY != null ? Math.max(0, Number(resolvedAnchorY) || 0) : undefined,
  }
  try {
    sessionStorage.setItem(MAP_RETURN_KEY, JSON.stringify(state))
  } catch {
    /* quota / private mode */
  }
}

/** @returns {MapReturnState | null} */
export function loadMapReturnState() {
  try {
    const raw = sessionStorage.getItem(MAP_RETURN_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    const id = Number(parsed?.propertyId)
    if (!Number.isFinite(id)) return null
    const scrollY = Number(parsed?.scrollY)
    const anchorY = Number(parsed?.anchorY)
    return {
      propertyId: id,
      viewMode: 'mapa',
      scrollY: Number.isFinite(scrollY) ? Math.max(0, scrollY) : undefined,
      anchorY: Number.isFinite(anchorY) ? Math.max(0, anchorY) : undefined,
    }
  } catch {
    return null
  }
}

export function clearMapReturnState() {
  try {
    sessionStorage.removeItem(MAP_RETURN_KEY)
  } catch {
    /* ignore */
  }
}

/**
 * @param {{ scrollY?: number, anchorY?: number }} target
 * @returns {() => void} cancel scheduled retries
 */
export function restorePageScroll({ scrollY, anchorY }) {
  const candidates = [scrollY, anchorY]
    .map((v) => (Number.isFinite(Number(v)) ? Math.max(0, Number(v)) : null))
    .filter((v) => v != null)
  const target = candidates.length > 0 ? Math.max(...candidates) : 0

  const apply = () => {
    window.scrollTo(0, target)
  }

  apply()
  const timers = [50, 120, 250, 450, 700, 1000, 1400].map((ms) => window.setTimeout(apply, ms))
  return () => timers.forEach((id) => window.clearTimeout(id))
}
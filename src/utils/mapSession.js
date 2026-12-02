const MAP_RETURN_KEY = 'sala-comercial.mapReturn.v1'

/** @typedef {{ propertyId: number, viewMode: 'mapa' }} MapReturnState */

/** @param {{ propertyId: number }} payload */
export function saveMapReturnState({ propertyId }) {
  /** @type {MapReturnState} */
  const state = { propertyId: Number(propertyId), viewMode: 'mapa' }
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
    return { propertyId: id, viewMode: 'mapa' }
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
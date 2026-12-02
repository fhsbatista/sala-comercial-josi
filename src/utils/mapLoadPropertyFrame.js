import L from 'leaflet'
import { isValidCoordinate } from './mapCoordinates.js'

const FRAME_MAX_ZOOM = 17
/** Padding superior do enquadramento (detalhes ficam no painel lateral, não no mapa). */
const FRAME_PADDING_TOP = 64
const FRAME_PADDING_SIDES = 56
const FRAME_PADDING_BOTTOM = 64
const SINGLE_POINT_ZOOM = 16
const FRAME_MOVE_FALLBACK_MS = 2600

/**
 * Enquadra LOAD + imóvel (zoom in se perto, zoom out se longe).
 * Resolve quando o movimento do mapa terminar (antes das animações de foco nos pins).
 * @param {import('leaflet').Map} map
 * @param {{ lat: number, lng: number }|null|undefined} loadCoordinates
 * @param {import('leaflet').LatLng | [number, number]} propertyLatLng
 * @returns {Promise<void>}
 */
export function frameLoadAndProperty(map, loadCoordinates, propertyLatLng) {
  if (!map || !propertyLatLng) return Promise.resolve()

  const propertyPoint = L.latLng(propertyLatLng)

  return new Promise((resolve) => {
    let settled = false
    const finish = () => {
      if (settled) return
      settled = true
      map.off('moveend', finish)
      window.clearTimeout(fallbackTimer)
      resolve()
    }

    const fallbackTimer = window.setTimeout(finish, FRAME_MOVE_FALLBACK_MS)
    map.once('moveend', finish)

    if (!isValidCoordinate(loadCoordinates)) {
      map.setView(propertyPoint, SINGLE_POINT_ZOOM, { animate: true })
      return
    }

    const loadPoint = L.latLng(loadCoordinates.lat, loadCoordinates.lng)
    const bounds = L.latLngBounds(loadPoint, propertyPoint)

    if (loadPoint.equals(propertyPoint)) {
      map.setView(propertyPoint, FRAME_MAX_ZOOM, { animate: true })
      return
    }

    map.fitBounds(bounds, {
      paddingTopLeft: L.point(FRAME_PADDING_SIDES, FRAME_PADDING_TOP),
      paddingBottomRight: L.point(FRAME_PADDING_SIDES, FRAME_PADDING_BOTTOM),
      animate: true,
      maxZoom: FRAME_MAX_ZOOM,
    })
  })
}
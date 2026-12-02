import L from 'leaflet'
import { isValidCoordinate } from './mapCoordinates.js'

const POPUP_TAIL_PX = 28
const FRAME_PADDING = { top: 200, right: 52, bottom: 52, left: 52 }
const FIT_BOUNDS_MAX_ZOOM = 16

/** @param {import('leaflet').Marker | null | undefined} marker */
function nudgePopupIntoView(marker) {
  const map = marker?._map
  const popupEl = marker?.getPopup()?.getElement()
  const container = map?.getContainer()
  if (!map || !popupEl || !container) return

  const mapRect = container.getBoundingClientRect()
  const popupRect = popupEl.getBoundingClientRect()
  const margin = 14

  let panX = 0
  let panY = 0

  if (popupRect.left < mapRect.left + margin) {
    panX = mapRect.left + margin - popupRect.left
  } else if (popupRect.right > mapRect.right - margin) {
    panX = mapRect.right - margin - popupRect.right
  }

  if (popupRect.top < mapRect.top + margin) {
    panY = mapRect.top + margin - popupRect.top
  } else if (popupRect.bottom > mapRect.bottom - margin) {
    panY = mapRect.bottom - margin - popupRect.bottom
  }

  if (panX !== 0 || panY !== 0) {
    map.panBy([panX, panY], { animate: true })
  }
}

/**
 * Enquadra LOAD + imóvel e garante espaço para o balão acima do pin.
 * @param {import('leaflet').Marker | null | undefined} marker
 * @param {{ lat: number, lng: number }|null|undefined} loadCoordinates
 */
export function frameMapForPropertyPopup(marker, loadCoordinates) {
  const map = marker?._map
  if (!map) return undefined

  const propertyLatLng = marker?.getLatLng()
  if (!propertyLatLng) return undefined

  const fit = () => {
    const popupEl = marker.getPopup()?.getElement()
    const popupH = popupEl?.offsetHeight ?? 0
    const topPad = Math.max(
      FRAME_PADDING.top,
      popupH > 0 ? popupH + POPUP_TAIL_PX + 32 : FRAME_PADDING.top,
    )

    if (isValidCoordinate(loadCoordinates)) {
      const bounds = L.latLngBounds(
        [loadCoordinates.lat, loadCoordinates.lng],
        propertyLatLng,
      )
      map.fitBounds(bounds, {
        paddingTopLeft: L.point(FRAME_PADDING.left, topPad),
        paddingBottomRight: L.point(FRAME_PADDING.right, FRAME_PADDING.bottom),
        animate: true,
        maxZoom: FIT_BOUNDS_MAX_ZOOM,
      })
      map.once('moveend', () => nudgePopupIntoView(marker))
      nudgePopupIntoView(marker)
      return
    }

    framePropertyOnly(marker, topPad)
  }

  let imageTimer = null
  const afterImage = () => fit()

  window.requestAnimationFrame(() => {
    fit()
    const img = marker.getPopup()?.getElement()?.querySelector('.photo-carousel__image')
    if (img && !img.complete) {
      img.addEventListener('load', afterImage, { once: true })
      imageTimer = window.setTimeout(afterImage, 450)
    }
  })

  return () => {
    if (imageTimer != null) window.clearTimeout(imageTimer)
  }
}

/** @param {import('leaflet').Marker} marker @param {number} topPad */
function framePropertyOnly(marker, topPad) {
  const map = marker._map
  if (!map) return

  const mapSize = map.getSize()
  const markerPoint = map.latLngToContainerPoint(marker.getLatLng())
  const mapCenter = L.point(mapSize.x / 2, mapSize.y / 2 + topPad * 0.15)
  const panOffset = markerPoint.subtract(mapCenter)
  map.panBy(panOffset, { animate: true })
  map.once('moveend', () => nudgePopupIntoView(marker))
}
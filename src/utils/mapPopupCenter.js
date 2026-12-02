import L from 'leaflet'

const POPUP_TAIL_PX = 28

/** @param {import('leaflet').Marker | null | undefined} marker */
export function panMapToCenterPopup(marker) {
  const map = marker?._map
  if (!map) return undefined

  const adjust = () => {
    const popup = marker.getPopup()
    const popupEl = popup?.getElement()
    if (!popupEl) return false

    const mapSize = map.getSize()
    if (mapSize.x <= 0 || mapSize.y <= 0) return false

    const popupH = popupEl.offsetHeight
    const popupW = popupEl.offsetWidth
    if (popupH < 8 || popupW < 8) return false

    const markerPoint = map.latLngToContainerPoint(marker.getLatLng())
    const popupCenter = L.point(markerPoint.x, markerPoint.y - popupH / 2 - POPUP_TAIL_PX)
    const mapCenter = L.point(mapSize.x / 2, mapSize.y / 2)
    const panOffset = popupCenter.subtract(mapCenter)

    if (Math.abs(panOffset.x) < 3 && Math.abs(panOffset.y) < 3) return true

    map.panBy(panOffset, { animate: true })
    return true
  }

  let imageTimer = null
  const afterImage = () => {
    adjust()
  }

  window.requestAnimationFrame(() => {
    adjust()
    const img = marker.getPopup()?.getElement()?.querySelector('.photo-carousel__image')
    if (img && !img.complete) {
      img.addEventListener('load', afterImage, { once: true })
      imageTimer = window.setTimeout(afterImage, 400)
    }
  })

  return () => {
    if (imageTimer != null) window.clearTimeout(imageTimer)
  }
}
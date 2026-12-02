/** @param {import('leaflet').Marker | null | undefined} marker */
export function panMapToCenterPopup(marker) {
  const map = marker?._map
  if (!map) return undefined

  const run = () => {
    const popup = marker.getPopup()
    const el = popup?.getElement()
    const container = map.getContainer()
    if (!el || !container) return

    const mapW = container.clientWidth
    const mapH = container.clientHeight
    if (mapW === 0 || mapH === 0) return

    const popupRect = el.getBoundingClientRect()
    const mapRect = container.getBoundingClientRect()
    const cx = popupRect.left + popupRect.width / 2 - mapRect.left
    const cy = popupRect.top + popupRect.height / 2 - mapRect.top
    const dx = cx - mapW / 2
    const dy = cy - mapH / 2

    if (Math.abs(dx) > 2 || Math.abs(dy) > 2) {
      map.panBy([-dx, -dy], { animate: true })
    }
  }

  window.requestAnimationFrame(() => {
    window.requestAnimationFrame(run)
  })
  const t1 = window.setTimeout(run, 80)
  const t2 = window.setTimeout(run, 300)

  return () => {
    window.clearTimeout(t1)
    window.clearTimeout(t2)
  }
}
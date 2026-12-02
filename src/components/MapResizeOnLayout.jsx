import { useEffect } from 'react'
import { useMap } from 'react-leaflet'

/**
 * Recalcula o tamanho do Leaflet quando o container flex do mapa muda (ex.: painel lateral).
 * @param {unknown} layoutKey — altere quando o layout ao redor do mapa mudar
 */
export default function MapResizeOnLayout({ layoutKey }) {
  const map = useMap()

  useEffect(() => {
    const container = map.getContainer()
    const wrap = container?.parentElement
    if (!wrap) return undefined

    const invalidate = () => {
      map.invalidateSize({ animate: false })
    }

    const scheduleInvalidate = () => {
      invalidate()
      requestAnimationFrame(invalidate)
    }

    scheduleInvalidate()

    const observer = new ResizeObserver(() => {
      scheduleInvalidate()
    })
    observer.observe(wrap)

    return () => observer.disconnect()
  }, [map, layoutKey])

  return null
}
import { useMemo } from 'react'
import L from 'leaflet'
import { Marker } from 'react-leaflet'
import { escapeHtml } from '../utils/mapPins.js'
import { formatDistancia } from '../utils/imoveis.js'
import { haversineKm } from '../utils/geo.js'

/**
 * @param {import('../data/imoveis.js').Imovel} imovel
 * @param {{ lat: number, lng: number }} loadCoordinates
 */
function distanceLabelText(imovel, loadCoordinates) {
  if (imovel.distanciaKm != null) return formatDistancia(imovel)
  if (imovel.coordenadas && loadCoordinates) {
    const km = haversineKm(loadCoordinates, imovel.coordenadas)
    return `${km.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} km`
  }
  return null
}

function createDistanceLabelIcon(text) {
  const safe = escapeHtml(text)
  return L.divIcon({
    className: '',
    html: `<div class="map-line-distance-label-wrap"><span class="map-line-distance-label">${safe}</span></div>`,
    iconSize: [1, 1],
    iconAnchor: [0, 0],
  })
}

export default function MapSelectionDistanceLabel({ loadCoordinates, imovel }) {
  const text = useMemo(
    () => distanceLabelText(imovel, loadCoordinates),
    [imovel, loadCoordinates],
  )

  const position = useMemo(() => {
    const { lat, lng } = imovel.coordenadas
    return [
      (loadCoordinates.lat + lat) / 2,
      (loadCoordinates.lng + lng) / 2,
    ]
  }, [loadCoordinates, imovel.coordenadas])

  const icon = useMemo(() => (text ? createDistanceLabelIcon(text) : null), [text])

  if (!text || !icon) return null

  return (
    <Marker
      position={position}
      icon={icon}
      interactive={false}
      keyboard={false}
      zIndexOffset={550}
      alt={`Distância: ${text}`}
    />
  )
}
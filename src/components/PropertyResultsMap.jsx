import { useEffect, useMemo, useRef } from 'react'
import { Link } from 'react-router-dom'
import { saveMapReturnState } from '../utils/mapSession.js'
import { MapContainer, TileLayer, Marker, Popup, Tooltip, Polyline, useMap } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import {
  createPinIcon,
  createPinIconWithLabel,
  getPropertyPinColor,
  MAP_MARKER_COLORS,
  MAP_MARKER_LABELS,
  truncateLabel,
} from '../utils/mapPins.js'
import { isValidCoordinate, partitionByValidCoordinates } from '../utils/mapCoordinates.js'
import { formatAluguel, formatArea, formatDistancia } from '../utils/imoveis.js'
import PhotoCarousel from './PhotoCarousel.jsx'
import { panMapToCenterPopup } from '../utils/mapPopupCenter.js'

const DEFAULT_LOAD_ZOOM = 14
const FOCUS_PROPERTY_ZOOM = 15
const MAP_LINE_COLOR = '#1e293b'

function CenterOnLoad({ loadCoordinates, enabled }) {
  const map = useMap()
  const centeredRef = useRef(false)

  useEffect(() => {
    if (!enabled || centeredRef.current || !isValidCoordinate(loadCoordinates)) return
    map.setView(
      [loadCoordinates.lat, loadCoordinates.lng],
      DEFAULT_LOAD_ZOOM,
      { animate: false },
    )
    centeredRef.current = true
  }, [map, loadCoordinates, enabled])

  return null
}

function FocusPropertyOnMap({ focusPropertyId, imoveis, loadCoordinates, onRestored }) {
  const map = useMap()
  const restoredRef = useRef(false)

  useEffect(() => {
    if (!focusPropertyId || restoredRef.current) return

    const imovel = imoveis.find((item) => item.id === focusPropertyId)
    if (!imovel?.coordenadas) return

    map.setView(
      [imovel.coordenadas.lat, imovel.coordenadas.lng],
      FOCUS_PROPERTY_ZOOM,
      { animate: false },
    )
    restoredRef.current = true
    onRestored?.()
  }, [map, focusPropertyId, imoveis, onRestored])

  return null
}

function avaliacaoPrefix(avaliacao) {
  if (avaliacao === 'gostei') return '♥ '
  if (avaliacao === 'descartado') return '✕ '
  return ''
}

function avaliacaoAltPrefix(avaliacao) {
  if (avaliacao === 'gostei') return 'Gostei: '
  if (avaliacao === 'descartado') return 'Descartado: '
  return ''
}

function PropertyMarker({ imovel, openPopupInitially = false, onInitialPopupOpen }) {
  const markerRef = useRef(null)
  const color = getPropertyPinColor(imovel.avaliacao)
  const tooltipText = truncateLabel(imovel.descricao, 40)

  useEffect(() => {
    const marker = markerRef.current
    const element = marker?.getElement()
    if (!element) return undefined

    const showTooltip = () => marker.openTooltip()
    const hideTooltip = () => marker.closeTooltip()
    element.addEventListener('focus', showTooltip)
    element.addEventListener('blur', hideTooltip)

    return () => {
      element.removeEventListener('focus', showTooltip)
      element.removeEventListener('blur', hideTooltip)
    }
  }, [])

  useEffect(() => {
    if (!openPopupInitially) return undefined
    const marker = markerRef.current
    if (!marker) return undefined

    const timer = window.setTimeout(() => {
      marker.openPopup()
      panMapToCenterPopup(marker)
      onInitialPopupOpen?.()
    }, 150)
    return () => window.clearTimeout(timer)
  }, [openPopupInitially, imovel.id, onInitialPopupOpen])

  const handlePopupOpen = () => {
    panMapToCenterPopup(markerRef.current)
  }

  return (
    <Marker
      ref={markerRef}
      position={[imovel.coordenadas.lat, imovel.coordenadas.lng]}
      icon={createPinIcon(color, { avaliacao: imovel.avaliacao })}
      alt={`${avaliacaoAltPrefix(imovel.avaliacao)}${imovel.descricao}`}
      title={imovel.descricao}
      eventHandlers={{
        popupopen: handlePopupOpen,
      }}
    >
      <Tooltip direction="top" offset={[0, -36]} opacity={0.95}>
        {`${avaliacaoPrefix(imovel.avaliacao)}${tooltipText}`}
      </Tooltip>
      <Popup
        key={imovel.id}
        className="results-map-popup"
        minWidth={240}
        maxWidth={320}
        autoPan={false}
      >
        <div className="results-map-popup__content">
          <PhotoCarousel key={imovel.id} fotos={imovel.fotos} alt={imovel.descricao} />
          <strong className="results-map-popup__title">
            {imovel.avaliacao === 'gostei' && (
              <span className="results-map-popup__avaliacao results-map-popup__avaliacao--gostei" aria-hidden="true">♥ </span>
            )}
            {imovel.avaliacao === 'descartado' && (
              <span className="results-map-popup__avaliacao results-map-popup__avaliacao--descartado" aria-hidden="true">✕ </span>
            )}
            {imovel.descricao}
          </strong>
          <dl className="results-map-popup__details">
            <div>
              <dt>Imobiliária</dt>
              <dd>{imovel.imobiliaria}</dd>
            </div>
            <div>
              <dt>Bairro</dt>
              <dd>{imovel.bairro}</dd>
            </div>
            <div>
              <dt>Aluguel</dt>
              <dd>{formatAluguel(imovel)}</dd>
            </div>
            <div>
              <dt>Área</dt>
              <dd>{formatArea(imovel)}</dd>
            </div>
            {imovel.distanciaKm != null && (
              <div>
                <dt>Distância da LOAD</dt>
                <dd>{formatDistancia(imovel)}</dd>
              </div>
            )}
          </dl>
          <Link
            to={`/imoveis/${imovel.id}`}
            className="btn btn--small btn--secondary results-map-popup__link"
            onClick={() => saveMapReturnState({ propertyId: imovel.id, scrollY: window.scrollY })}
          >
            Ver detalhes
          </Link>
        </div>
      </Popup>
    </Marker>
  )
}

export default function PropertyResultsMap({
  imoveis,
  loadCoordinates,
  onBackToList,
  focusPropertyId = null,
  onFocusRestored,
  onFocusedPopupOpen,
}) {
  const { withCoordinates, withoutCoordinates } = useMemo(
    () => partitionByValidCoordinates(imoveis),
    [imoveis],
  )

  const hasLoad = isValidCoordinate(loadCoordinates)
  const mapCount = withCoordinates.length
  const missingCount = withoutCoordinates.length

  const focusedImovel = useMemo(() => {
    if (!focusPropertyId) return null
    return withCoordinates.find((item) => item.id === focusPropertyId) ?? null
  }, [focusPropertyId, withCoordinates])

  const showFocusLine =
    hasLoad && focusedImovel?.coordenadas != null

  const mapCenter = useMemo(() => {
    if (focusedImovel?.coordenadas) {
      return [focusedImovel.coordenadas.lat, focusedImovel.coordenadas.lng]
    }
    if (hasLoad) {
      return [loadCoordinates.lat, loadCoordinates.lng]
    }
    if (withCoordinates.length > 0) {
      const first = withCoordinates[0].coordenadas
      return [first.lat, first.lng]
    }
    return [-20.811, -49.375]
  }, [hasLoad, loadCoordinates, withCoordinates, focusedImovel])

  if (imoveis.length > 0 && mapCount === 0) {
    return (
      <div className="results-map-empty">
        <p>
          Nenhum dos {imoveis.length} imóveis filtrados possui coordenadas válidas para exibir no mapa.
        </p>
        {missingCount > 0 && (
          <p className="results-map-empty__hint">
            {missingCount} {missingCount === 1 ? 'imóvel filtrado sem coordenadas' : 'imóveis filtrados sem coordenadas'}.
          </p>
        )}
        <button type="button" className="btn btn--primary" onClick={onBackToList}>
          Voltar à Lista
        </button>
      </div>
    )
  }

  if (imoveis.length === 0) {
    return (
      <div className="results-map-empty">
        <p>Nenhum imóvel encontrado com os filtros atuais.</p>
        <p className="results-map-empty__hint">Tente ajustar ou limpar os filtros, ou volte à lista.</p>
        <button type="button" className="btn btn--secondary" onClick={onBackToList}>
          Voltar à Lista
        </button>
      </div>
    )
  }

  return (
    <div className="results-map">
      <div className="results-map__meta">
        <p className="results-map__counts">
          <strong>{mapCount}</strong> {mapCount === 1 ? 'imóvel no mapa' : 'imóveis no mapa'}
          {missingCount > 0 && (
            <>
              {' · '}
              <span className="results-map__missing">
                {missingCount} {missingCount === 1 ? 'filtrado sem coordenadas' : 'filtrados sem coordenadas'}
              </span>
            </>
          )}
        </p>
        {!hasLoad && (
          <p className="results-map__notice" role="note">
            Coordenadas da LOAD não configuradas. Imóveis exibidos sem ponto de referência.
          </p>
        )}
      </div>

      <div className="results-map__canvas-wrap">
        <MapContainer
          center={mapCenter}
          zoom={focusPropertyId ? FOCUS_PROPERTY_ZOOM : DEFAULT_LOAD_ZOOM}
          scrollWheelZoom
          className="results-map__canvas"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          {focusPropertyId ? (
            <FocusPropertyOnMap
              focusPropertyId={focusPropertyId}
              imoveis={withCoordinates}
              loadCoordinates={loadCoordinates}
              onRestored={onFocusRestored}
            />
          ) : (
            <CenterOnLoad loadCoordinates={loadCoordinates} enabled={hasLoad} />
          )}
          {showFocusLine && (
            <Polyline
              positions={[
                [loadCoordinates.lat, loadCoordinates.lng],
                [focusedImovel.coordenadas.lat, focusedImovel.coordenadas.lng],
              ]}
              pathOptions={{
                color: MAP_LINE_COLOR,
                weight: 2.5,
                dashArray: '6 8',
                lineCap: 'round',
                opacity: 0.9,
              }}
            />
          )}
          {hasLoad && (
            <Marker
              position={[loadCoordinates.lat, loadCoordinates.lng]}
              icon={createPinIconWithLabel(MAP_MARKER_LABELS.load, MAP_MARKER_COLORS.load)}
              zIndexOffset={1000}
              alt="LOAD Facility"
              title="LOAD Facility"
            >
              <Popup>
                <strong>LOAD Facility</strong>
                <br />
                Ponto de referência da pesquisa
              </Popup>
            </Marker>
          )}
          {withCoordinates.map((imovel) => (
            <PropertyMarker
              key={imovel.id}
              imovel={imovel}
              openPopupInitially={focusPropertyId != null && imovel.id === focusPropertyId}
              onInitialPopupOpen={
                focusPropertyId != null && imovel.id === focusPropertyId
                  ? onFocusedPopupOpen
                  : undefined
              }
            />
          ))}
        </MapContainer>
      </div>

      <div className="results-map__legend" aria-label="Legenda do mapa">
        {hasLoad && (
          <span className="results-map__legend-item results-map__legend-item--load">
            <span className="results-map__legend-dot" aria-hidden="true" />
            LOAD Facility
          </span>
        )}
        <span className="results-map__legend-item results-map__legend-item--property">
          <span className="results-map__legend-dot" aria-hidden="true" />
          Imóvel
        </span>
        <span className="results-map__legend-item results-map__legend-item--liked">
          <span className="results-map__legend-dot" aria-hidden="true" />
          ♥ Gostei
        </span>
        <span className="results-map__legend-item results-map__legend-item--discarded">
          <span className="results-map__legend-dot" aria-hidden="true" />
          ✕ Descartado
        </span>
        {missingCount > 0 && (
          <span className="results-map__legend-item results-map__legend-item--missing">
            {missingCount} sem coordenadas (não exibidos)
          </span>
        )}
      </div>
    </div>
  )
}

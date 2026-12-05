import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { MapContainer, TileLayer, Marker, Popup, Tooltip, Polyline, useMap } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import {
  createPinIcon,
  createPinIconWithLabel,
  getPropertyPinColor,
  MAP_MARKER_COLORS,
  MAP_MARKER_LABELS,
  MAP_PIN_EMPHASIS_SCALE,
  syncMapMarkerWrapClasses,
  truncateLabel,
} from '../utils/mapPins.js'
import { isValidCoordinate, partitionByValidCoordinates } from '../utils/mapCoordinates.js'
import { frameLoadAndProperty } from '../utils/mapLoadPropertyFrame.js'
import MapPropertySidePanel from './MapPropertySidePanel.jsx'
import MapSelectionDistanceLabel from './MapSelectionDistanceLabel.jsx'
import MapResizeOnLayout from './MapResizeOnLayout.jsx'

const DEFAULT_LOAD_ZOOM = 14
const MAP_LINE_COLOR = '#0f172a'
const MAP_LINE_WEIGHT = 3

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

function FocusPropertyOnMap({ focusPropertyId, onRestored }) {
  const restoredRef = useRef(false)

  useEffect(() => {
    if (!focusPropertyId || restoredRef.current) return
    restoredRef.current = true
    onRestored?.()
  }, [focusPropertyId, onRestored])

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

const LOAD_FACILITY_ICON = createPinIconWithLabel(
  MAP_MARKER_LABELS.load,
  MAP_MARKER_COLORS.load,
)

function useMapMarkerFocusAnimation(markerRef, { dimmed, emphasized }) {
  useEffect(() => {
    const apply = () => {
      const wrap = markerRef.current?.getElement()?.querySelector('.map-marker-wrap')
      syncMapMarkerWrapClasses(wrap, { dimmed, emphasized })
    }

    apply()
    const raf = requestAnimationFrame(apply)
    return () => cancelAnimationFrame(raf)
  }, [dimmed, emphasized])
}

function LoadFacilityMarker({ position, emphasized, zIndexOffset, children }) {
  const markerRef = useRef(null)
  useMapMarkerFocusAnimation(markerRef, { dimmed: false, emphasized })

  return (
    <Marker
      ref={markerRef}
      position={position}
      icon={LOAD_FACILITY_ICON}
      zIndexOffset={zIndexOffset}
      alt="LOAD Facility"
      title="LOAD Facility"
    >
      {children}
    </Marker>
  )
}

function PropertyMarker({
  imovel,
  loadCoordinates,
  dimmed = false,
  isSelected = false,
  isActive = false,
  onBeginFocus,
  onCommitFocus,
  onMarkerSelectClose,
  openSelectionInitially = false,
  onInitialSelectionOpen,
}) {
  const markerRef = useRef(null)
  const map = useMap()
  const color = getPropertyPinColor(imovel.avaliacao)
  const tooltipText = truncateLabel(imovel.descricao, 40)
  const defaultPinHeight = 36
  const emphasizedPinHeight = Math.round(defaultPinHeight * MAP_PIN_EMPHASIS_SCALE)
  const icon = useMemo(
    () => createPinIcon(color, { avaliacao: imovel.avaliacao }),
    [color, imovel.avaliacao],
  )

  useMapMarkerFocusAnimation(markerRef, { dimmed, emphasized: isSelected })

  useEffect(() => {
    markerRef.current?.setIcon(icon)
  }, [icon])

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

  const runPropertyFocus = useCallback(() => {
    const framingGeneration = onBeginFocus?.(imovel.id)
    void frameLoadAndProperty(map, loadCoordinates, [
      imovel.coordenadas.lat,
      imovel.coordenadas.lng,
    ]).then(() => {
      if (framingGeneration != null) {
        onCommitFocus?.(framingGeneration, imovel.id)
      }
    })
  }, [map, loadCoordinates, imovel.coordenadas.lat, imovel.coordenadas.lng, imovel.id, onBeginFocus, onCommitFocus])

  useEffect(() => {
    if (!openSelectionInitially) return undefined

    const timer = window.setTimeout(() => {
      runPropertyFocus()
      onInitialSelectionOpen?.()
    }, 150)
    return () => window.clearTimeout(timer)
  }, [openSelectionInitially, imovel.id, onInitialSelectionOpen, runPropertyFocus])

  const handleMarkerClick = () => {
    if (isActive) {
      onMarkerSelectClose?.(imovel.id)
      return
    }
    runPropertyFocus()
  }

  return (
    <Marker
      ref={markerRef}
      position={[imovel.coordenadas.lat, imovel.coordenadas.lng]}
      icon={icon}
      zIndexOffset={isSelected ? 600 : 0}
      alt={`${avaliacaoAltPrefix(imovel.avaliacao)}${imovel.descricao}`}
      title={imovel.descricao}
      eventHandlers={{
        click: handleMarkerClick,
      }}
    >
      <Tooltip
        direction="top"
        offset={[0, isSelected ? -emphasizedPinHeight : -defaultPinHeight]}
        opacity={0.95}
      >
        {`${avaliacaoPrefix(imovel.avaliacao)}${tooltipText}`}
      </Tooltip>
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
  onAvaliacaoChange,
  updatingAvaliacaoId = null,
}) {
  const { withCoordinates, withoutCoordinates } = useMemo(
    () => partitionByValidCoordinates(imoveis),
    [imoveis],
  )

  const hasLoad = isValidCoordinate(loadCoordinates)
  const mapCount = withCoordinates.length
  const missingCount = withoutCoordinates.length
  const [activePropertyId, setActivePropertyId] = useState(focusPropertyId)
  const [visualFocusPropertyId, setVisualFocusPropertyId] = useState(null)
  const framingGenerationRef = useRef(0)

  useEffect(() => {
    if (focusPropertyId != null) {
      setActivePropertyId(focusPropertyId)
      setVisualFocusPropertyId(null)
    }
  }, [focusPropertyId])

  const invalidateFocusFraming = useCallback(() => {
    framingGenerationRef.current += 1
  }, [])

  const beginFocus = useCallback((propertyId) => {
    framingGenerationRef.current += 1
    const generation = framingGenerationRef.current
    setVisualFocusPropertyId(null)
    setActivePropertyId(propertyId)
    return generation
  }, [])

  const commitFocus = useCallback((generation, propertyId) => {
    if (generation === framingGenerationRef.current) {
      setVisualFocusPropertyId(propertyId)
    }
  }, [])

  const handleMarkerSelectClose = useCallback(
    (propertyId) => {
      setActivePropertyId((active) => {
        if (active !== propertyId) return active
        invalidateFocusFraming()
        setVisualFocusPropertyId(null)
        return null
      })
    },
    [invalidateFocusFraming],
  )

  const panelImovel = useMemo(() => {
    if (activePropertyId == null) return null
    return withCoordinates.find((item) => item.id === activePropertyId) ?? null
  }, [activePropertyId, withCoordinates])

  const focusedImovel = useMemo(() => {
    if (visualFocusPropertyId == null) return null
    return withCoordinates.find((item) => item.id === visualFocusPropertyId) ?? null
  }, [visualFocusPropertyId, withCoordinates])

  const showSelectionLine =
    hasLoad && focusedImovel?.coordenadas != null

  const mapCenter = useMemo(() => {
    if (hasLoad) {
      return [loadCoordinates.lat, loadCoordinates.lng]
    }
    if (withCoordinates.length > 0) {
      const first = withCoordinates[0].coordenadas
      return [first.lat, first.lng]
    }
    return [-20.811, -49.375]
  }, [hasLoad, loadCoordinates, withCoordinates])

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

      <div className="results-map__stage">
        <div className="results-map__canvas-wrap">
          <MapContainer
            center={mapCenter}
            zoom={DEFAULT_LOAD_ZOOM}
            scrollWheelZoom
            className="results-map__canvas"
          >
          <MapResizeOnLayout layoutKey={panelImovel?.id ?? 'no-panel'} />
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          {focusPropertyId ? (
            <FocusPropertyOnMap focusPropertyId={focusPropertyId} onRestored={onFocusRestored} />
          ) : (
            <CenterOnLoad loadCoordinates={loadCoordinates} enabled={hasLoad} />
          )}
          {showSelectionLine && (
            <>
              <Polyline
                positions={[
                  [loadCoordinates.lat, loadCoordinates.lng],
                  [focusedImovel.coordenadas.lat, focusedImovel.coordenadas.lng],
                ]}
                pathOptions={{
                  color: MAP_LINE_COLOR,
                  weight: MAP_LINE_WEIGHT,
                  dashArray: '8 10',
                  lineCap: 'round',
                  opacity: 0.95,
                }}
              />
              <MapSelectionDistanceLabel
                loadCoordinates={loadCoordinates}
                imovel={focusedImovel}
              />
            </>
          )}
          {hasLoad && (
            <LoadFacilityMarker
              position={[loadCoordinates.lat, loadCoordinates.lng]}
              emphasized={visualFocusPropertyId != null}
              zIndexOffset={visualFocusPropertyId != null ? 800 : 1000}
            >
              <Popup>
                <strong>LOAD Facility</strong>
                <br />
                Ponto de referência da pesquisa
              </Popup>
            </LoadFacilityMarker>
          )}
          {withCoordinates.map((imovel) => (
            <PropertyMarker
              key={imovel.id}
              imovel={imovel}
              loadCoordinates={loadCoordinates}
              dimmed={visualFocusPropertyId != null && imovel.id !== visualFocusPropertyId}
              isSelected={visualFocusPropertyId === imovel.id}
              onBeginFocus={beginFocus}
              onCommitFocus={commitFocus}
              isActive={activePropertyId === imovel.id}
              onMarkerSelectClose={handleMarkerSelectClose}
              openSelectionInitially={focusPropertyId != null && imovel.id === focusPropertyId}
              onInitialSelectionOpen={
                focusPropertyId != null && imovel.id === focusPropertyId
                  ? onFocusedPopupOpen
                  : undefined
              }
            />
          ))}
          </MapContainer>
        </div>
        {panelImovel && (
          <MapPropertySidePanel
            imovel={panelImovel}
            onClose={() => handleMarkerSelectClose(panelImovel.id)}
            onAvaliacaoChange={onAvaliacaoChange}
            updatingAvaliacao={updatingAvaliacaoId === panelImovel.id}
          />
        )}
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
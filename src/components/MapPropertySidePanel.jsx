import { Link } from 'react-router-dom'
import { saveMapReturnState } from '../utils/mapSession.js'
import { formatAluguel, formatArea, formatDistancia } from '../utils/imoveis.js'
import PhotoCarousel from './PhotoCarousel.jsx'
import PropertyAvaliacaoActions from './PropertyAvaliacaoActions.jsx'

export default function MapPropertySidePanel({
  imovel,
  onClose,
  onAvaliacaoChange,
  updatingAvaliacao = false,
}) {
  return (
    <aside className="results-map-side-panel" aria-label="Detalhes do imóvel selecionado">
      <h2 className="results-map-side-panel__header">
        <span className="results-map-side-panel__heading">Imóvel no mapa</span>
        <button
          type="button"
          className="results-map-side-panel__close"
          onClick={onClose}
          aria-label="Fechar painel de detalhes"
        >
          ×
        </button>
      </h2>
      <div className="results-map-side-panel__body results-map-popup__content">
        <PhotoCarousel key={imovel.id} fotos={imovel.fotos} alt={imovel.descricao} />
        <strong className="results-map-popup__title">
          {imovel.avaliacao === 'gostei' && (
            <span className="results-map-popup__avaliacao results-map-popup__avaliacao--gostei" aria-hidden="true">
              ♥{' '}
            </span>
          )}
          {imovel.avaliacao === 'descartado' && (
            <span className="results-map-popup__avaliacao results-map-popup__avaliacao--descartado" aria-hidden="true">
              ✕{' '}
            </span>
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

        <div className="results-map-side-panel__avaliacao">
          <PropertyAvaliacaoActions
            imovel={imovel}
            onAvaliacaoChange={onAvaliacaoChange}
            updating={updatingAvaliacao}
            compact
          />
        </div>

        <Link
          to={`/imoveis/${imovel.id}`}
          className="btn btn--small btn--secondary results-map-popup__link"
          onClick={() => saveMapReturnState({ propertyId: imovel.id, scrollY: window.scrollY })}
        >
          Ver página completa
        </Link>
      </div>
    </aside>
  )
}
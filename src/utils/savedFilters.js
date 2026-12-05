import { DEFAULT_FILTERS } from './imoveis.js'

const STORAGE_KEY = 'sala-comercial.savedFilters.v1'

/** @typedef {{ id: string, name: string, filtros: typeof DEFAULT_FILTERS, sortBy: string, createdAt: string }} SavedFilterPreset */

/** @typedef {{ presets: SavedFilterPreset[], activePresetId: string|null, lastSession: { filtros: typeof DEFAULT_FILTERS, sortBy: string, viewMode?: 'lista' | 'mapa' } }} SavedFiltersState */

/** @param {Record<string, unknown>|undefined|null} raw */
export function normalizeFiltros(raw) {
  const filtros = { ...DEFAULT_FILTERS }

  if (raw && typeof raw === 'object') {
    for (const key of Object.keys(DEFAULT_FILTERS)) {
      if (key in raw) filtros[key] = raw[key]
    }
    if (typeof raw.bairro === 'string' && raw.bairro.trim()) {
      filtros.bairros = [raw.bairro.trim()]
    }
  }

  if (!Array.isArray(filtros.bairros)) {
    filtros.bairros = []
  } else {
    filtros.bairros = [...new Set(filtros.bairros.filter((b) => typeof b === 'string' && b.trim()))]
  }

  return filtros
}

/** @returns {SavedFiltersState} */
export function createEmptyState() {
  return {
    presets: [],
    activePresetId: null,
    lastSession: {
      filtros: { ...DEFAULT_FILTERS },
      sortBy: 'distancia_asc',
      viewMode: 'mapa',
    },
  }
}

/** @returns {SavedFiltersState} */
export function loadSavedFiltersState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return createEmptyState()
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return createEmptyState()
    const presets = Array.isArray(parsed.presets)
      ? parsed.presets.map((preset) => ({
          ...preset,
          filtros: normalizeFiltros(preset.filtros),
        }))
      : []

    return {
      presets,
      activePresetId: parsed.activePresetId ?? null,
      lastSession: {
        filtros: normalizeFiltros(parsed.lastSession?.filtros),
        sortBy: parsed.lastSession?.sortBy ?? 'distancia_asc',
        viewMode: parsed.lastSession?.viewMode === 'lista' ? 'lista' : 'mapa',
      },
    }
  } catch {
    return createEmptyState()
  }
}

/** @param {SavedFiltersState} state */
export function persistSavedFiltersState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
}

/** @param {unknown} value */
function filterValueEqual(key, value, other) {
  if (Array.isArray(DEFAULT_FILTERS[key])) {
    const left = Array.isArray(value) ? value : []
    const right = Array.isArray(other) ? other : []
    if (left.length !== right.length) return false
    const sortedLeft = [...left].sort((x, y) => x.localeCompare(y, 'pt-BR'))
    const sortedRight = [...right].sort((x, y) => x.localeCompare(y, 'pt-BR'))
    return sortedLeft.every((item, index) => item === sortedRight[index])
  }
  return String(value ?? '') === String(other ?? '')
}

/** @param {typeof DEFAULT_FILTERS} a @param {typeof DEFAULT_FILTERS} b */
export function filtersEqual(a, b) {
  return Object.keys(DEFAULT_FILTERS).every((key) =>
    filterValueEqual(key, a[key], b[key]),
  )
}

/** @param {SavedFilterPreset} preset @param {typeof DEFAULT_FILTERS} filtros @param {string} sortBy */
export function presetMatchesCurrent(preset, filtros, sortBy) {
  return filtersEqual(preset.filtros, filtros) && preset.sortBy === sortBy
}

/** @param {string} name @param {typeof DEFAULT_FILTERS} filtros @param {string} sortBy */
export function createPreset(name, filtros, sortBy) {
  return {
    id: crypto.randomUUID(),
    name: name.trim(),
    filtros: { ...filtros },
    sortBy,
    createdAt: new Date().toISOString(),
  }
}

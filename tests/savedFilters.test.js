import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { DEFAULT_FILTERS } from '../src/utils/imoveis.js'
import {
  createPreset,
  filtersEqual,
  normalizeFiltros,
  presetMatchesCurrent,
} from '../src/utils/savedFilters.js'

describe('savedFilters', () => {
  it('filtersEqual compares all filter fields', () => {
    assert.equal(filtersEqual(DEFAULT_FILTERS, { ...DEFAULT_FILTERS }), true)
    assert.equal(
      filtersEqual(DEFAULT_FILTERS, { ...DEFAULT_FILTERS, distanciaMax: '5' }),
      false,
    )
  })

  it('normalizeFiltros migrates legacy single bairro string', () => {
    assert.deepEqual(normalizeFiltros({ bairro: 'Centro' }).bairros, ['Centro'])
    assert.deepEqual(normalizeFiltros({ bairros: ['A', 'B'] }).bairros, ['A', 'B'])
    assert.deepEqual(normalizeFiltros({}).bairros, [])
  })

  it('filtersEqual compares bairros arrays regardless of order', () => {
    assert.equal(
      filtersEqual(
        { ...DEFAULT_FILTERS, bairros: ['Boa Vista', 'Centro'] },
        { ...DEFAULT_FILTERS, bairros: ['Centro', 'Boa Vista'] },
      ),
      true,
    )
  })

  it('createPreset stores filtros and sortBy snapshot', () => {
    const filtros = { ...DEFAULT_FILTERS, busca: 'pilates', distanciaMax: '3' }
    const preset = createPreset('Estúdio pilates', filtros, 'distancia_asc')
    assert.equal(preset.name, 'Estúdio pilates')
    assert.equal(preset.filtros.busca, 'pilates')
    assert.equal(preset.sortBy, 'distancia_asc')
    assert.ok(preset.id)
  })

  it('presetMatchesCurrent detects dirty state', () => {
    const preset = createPreset(
      'Teste',
      { ...DEFAULT_FILTERS, bairros: ['Centro', 'Boa Vista'] },
      'preco_asc',
    )
    assert.equal(
      presetMatchesCurrent(
        preset,
        { ...DEFAULT_FILTERS, bairros: ['Centro', 'Boa Vista'] },
        'preco_asc',
      ),
      true,
    )
    assert.equal(
      presetMatchesCurrent(preset, { ...DEFAULT_FILTERS, bairros: ['Centro'] }, 'preco_asc'),
      false,
    )
  })
})

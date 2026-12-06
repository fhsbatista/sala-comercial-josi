const TIPOS_URL = ['individual', 'busca']
const STATUS_VALIDOS = ['verificado', 'não verificado', 'link de busca', 'possivelmente expirado']

function trimOrNull(value) {
  if (value === undefined || value === null) return null
  const trimmed = String(value).trim()
  return trimmed === '' ? null : trimmed
}

function parseNumber(value, field, fields, { min, positive = false } = {}) {
  if (value === undefined || value === null || value === '') {
    fields[field] = 'Campo obrigatório'
    return null
  }
  const parsed = Number(value)
  if (!Number.isFinite(parsed)) {
    fields[field] = 'Deve ser um número válido'
    return null
  }
  if (positive && parsed <= 0) {
    fields[field] = 'Deve ser maior que zero'
    return null
  }
  if (min != null && parsed < min) {
    fields[field] = `Deve ser no mínimo ${min}`
    return null
  }
  return parsed
}

function parseOptionalNumber(value, field, fields, { min, max } = {}) {
  if (value === undefined || value === null || value === '') return null
  const parsed = Number(value)
  if (!Number.isFinite(parsed)) {
    fields[field] = 'Deve ser um número válido'
    return null
  }
  if (min != null && parsed < min) {
    fields[field] = `Deve ser no mínimo ${min}`
    return null
  }
  if (max != null && parsed > max) {
    fields[field] = `Deve ser no máximo ${max}`
    return null
  }
  return parsed
}

function defaultStatus(tipoUrl) {
  return tipoUrl === 'busca' ? 'link de busca' : 'não verificado'
}

const PATCH_FIELDS = ['latitude', 'longitude', 'endereco', 'observacoes']

export function validatePropertyPatch(body) {
  const fields = {}
  const hasField = (key) => Object.prototype.hasOwnProperty.call(body, key)

  if (!PATCH_FIELDS.some(hasField)) {
    fields._ = 'Informe ao menos um campo para atualizar'
    return { ok: false, fields }
  }

  let latitude
  let longitude
  if (hasField('latitude') || hasField('longitude')) {
    latitude = parseOptionalNumber(body.latitude, 'latitude', fields, { min: -90, max: 90 })
    longitude = parseOptionalNumber(body.longitude, 'longitude', fields, { min: -180, max: 180 })
    const hasLat = latitude != null
    const hasLng = longitude != null
    if (!hasField('latitude') || !hasField('longitude')) {
      fields.latitude = 'Latitude e longitude devem ser enviadas juntas'
      fields.longitude = 'Latitude e longitude devem ser enviadas juntas'
    } else if (hasLat !== hasLng) {
      fields.latitude = 'Latitude e longitude devem ser informadas juntas'
      fields.longitude = 'Latitude e longitude devem ser informadas juntas'
    }
  }

  const endereco = hasField('endereco') ? trimOrNull(body.endereco) : undefined
  if (hasField('endereco') && !endereco) {
    fields.endereco = 'Campo obrigatório'
  }

  const observacoes = hasField('observacoes') ? trimOrNull(body.observacoes) : undefined

  if (Object.keys(fields).length > 0) {
    return { ok: false, fields }
  }

  const data = {}
  if (hasField('latitude') && hasField('longitude')) {
    data.latitude = latitude
    data.longitude = longitude
  }
  if (hasField('endereco')) data.endereco = endereco
  if (hasField('observacoes')) data.observacoes = observacoes

  return { ok: true, data }
}

export function validatePropertyInput(body, { isUpdate = false } = {}) {
  const fields = {}

  const imobiliaria = trimOrNull(body.imobiliaria)
  const descricao = trimOrNull(body.descricao)
  const bairro = trimOrNull(body.bairro)
  const endereco = trimOrNull(body.endereco)
  const url = trimOrNull(body.url)
  const encargos = trimOrNull(body.encargos)
  const ultimaVerificacao = trimOrNull(body.ultimaVerificacao)
  const observacoes = trimOrNull(body.observacoes)

  if (!imobiliaria) fields.imobiliaria = 'Campo obrigatório'
  if (!descricao) fields.descricao = 'Campo obrigatório'
  if (!bairro) fields.bairro = 'Campo obrigatório'
  if (!endereco) fields.endereco = 'Campo obrigatório'
  if (!url) {
    fields.url = 'Campo obrigatório'
  } else if (!/^https?:\/\/.+/i.test(url)) {
    fields.url = 'Deve ser uma URL HTTP(S) válida'
  }

  const areaM2 = parseNumber(body.areaM2, 'areaM2', fields, { positive: true })
  const aluguel = parseNumber(body.aluguel, 'aluguel', fields, { positive: true })

  const tipoUrl = trimOrNull(body.tipoUrl)
  if (!tipoUrl) {
    fields.tipoUrl = 'Campo obrigatório'
  } else if (!TIPOS_URL.includes(tipoUrl)) {
    fields.tipoUrl = 'Valor inválido'
  }

  let status = trimOrNull(body.status)
  if (!status) {
    status = tipoUrl ? defaultStatus(tipoUrl) : null
  } else if (!STATUS_VALIDOS.includes(status)) {
    fields.status = 'Valor inválido'
  }

  if (tipoUrl === 'busca' && status && status !== 'link de busca' && !isUpdate) {
    // allow manual override but warn via consistency - plan says allow manual adjustment
  }

  const latitude = parseOptionalNumber(body.latitude, 'latitude', fields, { min: -90, max: 90 })
  const longitude = parseOptionalNumber(body.longitude, 'longitude', fields, { min: -180, max: 180 })

  const hasLat = latitude != null
  const hasLng = longitude != null
  if (hasLat !== hasLng) {
    fields.latitude = 'Latitude e longitude devem ser informadas juntas'
    fields.longitude = 'Latitude e longitude devem ser informadas juntas'
  }

  if (Object.keys(fields).length > 0) {
    return { ok: false, fields }
  }

  return {
    ok: true,
    data: {
      imobiliaria,
      descricao,
      bairro,
      endereco,
      areaM2,
      aluguel,
      encargos,
      latitude: hasLat ? latitude : null,
      longitude: hasLng ? longitude : null,
      url,
      tipoUrl,
      status: status ?? defaultStatus(tipoUrl),
      ultimaVerificacao,
      observacoes,
    },
  }
}

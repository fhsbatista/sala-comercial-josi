const MAX_NOME = 120
const MAX_LINHAS = 80

function trimText(value) {
  if (value === undefined || value === null) return ''
  return String(value).trim()
}

function numeroSeguro(valor, fallback) {
  const n = Number(valor)
  return Number.isFinite(n) ? n : fallback
}

function normalizarMesInicial(valor) {
  if (typeof valor !== 'string') return null
  const match = /^(\d{4})-(\d{2})$/.exec(valor.trim())
  if (!match) return null
  const ano = Number(match[1])
  const mes = Number(match[2])
  if (ano < 2000 || ano > 2100 || mes < 1 || mes > 12) return null
  return `${match[1]}-${match[2]}`
}

/** @param {unknown} linhas @param {string} campo @param {Record<string, string>} fields */
function validarLinhas(linhas, campo, fields) {
  if (!Array.isArray(linhas)) {
    fields[campo] = 'Deve ser uma lista'
    return null
  }
  if (linhas.length > MAX_LINHAS) {
    fields[campo] = `No máximo ${MAX_LINHAS} itens`
    return null
  }

  return linhas.map((item, index) => {
    if (!item || typeof item !== 'object') {
      fields[`${campo}[${index}]`] = 'Item inválido'
      return null
    }
    const raw = /** @type {{ id?: unknown, nome?: unknown, valor?: unknown }} */ (item)
    const valor = Number(raw.valor)
    if (!Number.isFinite(valor) || valor < 0) {
      fields[`${campo}[${index}].valor`] = 'Valor inválido'
      return null
    }
    return {
      id: typeof raw.id === 'string' && raw.id ? raw.id : `item-${index}`,
      nome: typeof raw.nome === 'string' ? raw.nome.slice(0, 120) : '',
      valor,
    }
  })
}

/**
 * @param {unknown} body
 * @returns {{ ok: true, data: { nome: string, parametros: object } } | { ok: false, fields: Record<string, string> }}
 */
export function validateOrcamentoPilatesInput(body) {
  const fields = {}
  const payload = body && typeof body === 'object' ? /** @type {Record<string, unknown>} */ (body) : {}

  const nome = trimText(payload.nome)
  if (!nome) fields.nome = 'Informe um nome'
  else if (nome.length > MAX_NOME) fields.nome = `No máximo ${MAX_NOME} caracteres`

  const parametrosRaw = payload.parametros
  if (!parametrosRaw || typeof parametrosRaw !== 'object' || Array.isArray(parametrosRaw)) {
    fields.parametros = 'Parâmetros obrigatórios'
    return { ok: false, fields }
  }

  const p = /** @type {Record<string, unknown>} */ (parametrosRaw)
  const despesasMensais = validarLinhas(p.despesasMensais, 'parametros.despesasMensais', fields)
  const investimentosIniciais = validarLinhas(p.investimentosIniciais, 'parametros.investimentosIniciais', fields)
  const taxasContabeis = validarLinhas(p.taxasContabeis, 'parametros.taxasContabeis', fields)
  const mesInicial = normalizarMesInicial(p.mesInicial)

  if (!mesInicial) fields['parametros.mesInicial'] = 'Use o formato AAAA-MM'

  const parametros = {
    alunosIniciais: Math.max(0, numeroSeguro(p.alunosIniciais, 0)),
    novosPorMes: Math.max(0, numeroSeguro(p.novosPorMes, 0)),
    mensalidadeAtuais: Math.max(0, numeroSeguro(p.mensalidadeAtuais, 0)),
    mensalidadeNovos: Math.max(0, numeroSeguro(p.mensalidadeNovos, 0)),
    saidaAtuais: Math.max(0, numeroSeguro(p.saidaAtuais, 0)),
    saidaNovos: Math.max(0, numeroSeguro(p.saidaNovos, 0)),
    horizonteMeses: Math.max(3, Math.min(60, Math.round(numeroSeguro(p.horizonteMeses, 24)))),
    mesInicial,
    despesasMensais: despesasMensais?.every(Boolean) ? despesasMensais : null,
    investimentosIniciais: investimentosIniciais?.every(Boolean) ? investimentosIniciais : null,
    taxasContabeis: taxasContabeis?.every(Boolean) ? taxasContabeis : null,
    impostoReceitaPct: Math.max(0, Math.min(100, numeroSeguro(p.impostoReceitaPct, 0))),
  }

  if (
    !parametros.despesasMensais ||
    !parametros.investimentosIniciais ||
    !parametros.taxasContabeis
  ) {
    // fields already filled by validarLinhas when invalid
    if (!fields['parametros.despesasMensais'] && !parametros.despesasMensais) {
      fields['parametros.despesasMensais'] = 'Lista inválida'
    }
    if (!fields['parametros.investimentosIniciais'] && !parametros.investimentosIniciais) {
      fields['parametros.investimentosIniciais'] = 'Lista inválida'
    }
    if (!fields['parametros.taxasContabeis'] && !parametros.taxasContabeis) {
      fields['parametros.taxasContabeis'] = 'Lista inválida'
    }
  }

  if (Object.keys(fields).length > 0) {
    return { ok: false, fields }
  }

  return {
    ok: true,
    data: {
      nome,
      parametros,
    },
  }
}

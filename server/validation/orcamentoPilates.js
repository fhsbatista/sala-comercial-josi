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
 * Aceita grupos novos ou migra legado alunosIniciais/mensalidadeAtuais.
 * @param {Record<string, unknown>} p
 * @param {Record<string, string>} fields
 */
function validarGruposAlunos(p, fields) {
  if (Array.isArray(p.gruposAlunos)) {
    if (p.gruposAlunos.length > MAX_LINHAS) {
      fields['parametros.gruposAlunos'] = `No máximo ${MAX_LINHAS} grupos`
      return null
    }

    const grupos = p.gruposAlunos.map((item, index) => {
      if (!item || typeof item !== 'object') {
        fields[`parametros.gruposAlunos[${index}]`] = 'Item inválido'
        return null
      }
      const raw = /** @type {{ id?: unknown, nome?: unknown, quantidade?: unknown, mensalidade?: unknown }} */ (item)
      const quantidade = Number(raw.quantidade)
      const mensalidade = Number(raw.mensalidade)
      if (!Number.isFinite(quantidade) || quantidade < 0) {
        fields[`parametros.gruposAlunos[${index}].quantidade`] = 'Quantidade inválida'
        return null
      }
      if (!Number.isFinite(mensalidade) || mensalidade < 0) {
        fields[`parametros.gruposAlunos[${index}].mensalidade`] = 'Mensalidade inválida'
        return null
      }
      return {
        id: typeof raw.id === 'string' && raw.id ? raw.id : `grupo-${index}`,
        nome: typeof raw.nome === 'string' ? raw.nome.slice(0, 120) : '',
        quantidade,
        mensalidade,
      }
    })

    if (!grupos.every(Boolean)) return null
    return grupos
  }

  // Legado: um único grupo a partir de alunosIniciais + mensalidadeAtuais
  const quantidade = Math.max(0, numeroSeguro(p.alunosIniciais, 0))
  const mensalidade = Math.max(0, numeroSeguro(p.mensalidadeAtuais, 0))
  return [
    {
      id: 'grupo-migrado-atuais',
      nome: 'Alunos atuais',
      quantidade,
      mensalidade,
    },
  ]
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
  const gruposAlunos = validarGruposAlunos(p, fields)
  const mesInicial = normalizarMesInicial(p.mesInicial)

  if (!mesInicial) fields['parametros.mesInicial'] = 'Use o formato AAAA-MM'

  const parametros = {
    gruposAlunos,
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
    !parametros.taxasContabeis ||
    !parametros.gruposAlunos
  ) {
    if (!fields['parametros.despesasMensais'] && !parametros.despesasMensais) {
      fields['parametros.despesasMensais'] = 'Lista inválida'
    }
    if (!fields['parametros.investimentosIniciais'] && !parametros.investimentosIniciais) {
      fields['parametros.investimentosIniciais'] = 'Lista inválida'
    }
    if (!fields['parametros.taxasContabeis'] && !parametros.taxasContabeis) {
      fields['parametros.taxasContabeis'] = 'Lista inválida'
    }
    if (!fields['parametros.gruposAlunos'] && !parametros.gruposAlunos) {
      fields['parametros.gruposAlunos'] = 'Lista inválida'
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

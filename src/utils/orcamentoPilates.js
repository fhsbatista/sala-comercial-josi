/**
 * Projeção financeira de studio de Pilates.
 * Todos os textos da UI usam português; estes nomes são só código.
 */

import { gravarCookie, lerCookie } from './cookies.js'

const COOKIE_ORCAMENTO = 'orcamento_pilates'
const COOKIE_MAX_AGE = 60 * 60 * 24 * 365

/** @typedef {{ id: string, nome: string, valor: number }} LinhaCusto */

/**
 * @typedef {object} ParametrosOrcamento
 * @property {number} alunosIniciais
 * @property {number} novosPorMes
 * @property {number} mensalidadeAtuais
 * @property {number} mensalidadeNovos
 * @property {number} saidaAtuais  quantidade mensal que cancela (alunos atuais)
 * @property {number} saidaNovos   quantidade mensal que cancela (alunos novos)
 * @property {number} horizonteMeses
 * @property {string} mesInicial  YYYY-MM
 * @property {LinhaCusto[]} despesasMensais
 * @property {LinhaCusto[]} investimentosIniciais
 * @property {LinhaCusto[]} taxasContabeis  custos fixos de contabilidade / taxas
 * @property {number} impostoReceitaPct  % sobre a receita mensal (ex.: Simples)
 */

/**
 * @typedef {object} MesProjecao
 * @property {number} mes
 * @property {string} rotulo  ex.: "jan/2026"
 * @property {string} rotuloLongo  ex.: "janeiro de 2026"
 * @property {number} alunosAtuais
 * @property {number} alunosNovos
 * @property {number} alunosTotal
 * @property {number} receita
 * @property {number} custo
 * @property {number} imposto
 * @property {number} lucro
 * @property {number} lucroAcumulado
 * @property {number} retornoPct  (lucroAcumulado - investimento) / investimento * 100; null se investimento 0
 */

/**
 * @typedef {object} ResultadoProjecao
 * @property {MesProjecao[]} meses
 * @property {number} custoMensal
 * @property {number} investimentoInicial
 * @property {number|null} mesRecuperacao  índice 1-based do mês em que o lucro acumulado cobre o investimento
 * @property {string|null} rotuloRecuperacao  ex.: "jan/2027" (pode ser além do horizonte do gráfico)
 * @property {number} receitaMes1
 * @property {number} lucroMes1
 * @property {number} receitaFinal
 * @property {number} lucroFinal
 */

export function criarIdLinha() {
  return `l-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
}

export function despesasMensaisPadrao() {
  return [
    { id: criarIdLinha(), nome: 'Aluguel', valor: 3500 },
    { id: criarIdLinha(), nome: 'IPTU (mensalizado)', valor: 200 },
    { id: criarIdLinha(), nome: 'Condomínio', valor: 400 },
    { id: criarIdLinha(), nome: 'Internet', valor: 120 },
    { id: criarIdLinha(), nome: 'Água', valor: 80 },
    { id: criarIdLinha(), nome: 'Energia', valor: 350 },
    { id: criarIdLinha(), nome: 'Pró-labore', valor: 3000 },
  ]
}

export function investimentosIniciaisPadrao() {
  return [
    { id: criarIdLinha(), nome: 'Reforma / adequação', valor: 8000 },
    { id: criarIdLinha(), nome: 'Pintura / fachada', valor: 2500 },
    { id: criarIdLinha(), nome: 'Mudança / transporte de equipamentos', valor: 1500 },
    { id: criarIdLinha(), nome: 'Mobiliário / acessórios', valor: 3000 },
    { id: criarIdLinha(), nome: 'Marketing de abertura', valor: 1000 },
  ]
}

export function taxasContabeisPadrao() {
  return [
    { id: criarIdLinha(), nome: 'Contador', valor: 400 },
    { id: criarIdLinha(), nome: 'Alvará de funcionamento (mensalizado)', valor: 80 },
    { id: criarIdLinha(), nome: 'Vigilância sanitária (mensalizado)', valor: 50 },
    { id: criarIdLinha(), nome: 'Taxa de publicidade / propaganda', valor: 40 },
    { id: criarIdLinha(), nome: 'Certificado digital / taxas anuais (mensalizado)', valor: 30 },
  ]
}

const NOMES_MES_CURTO = [
  'jan', 'fev', 'mar', 'abr', 'mai', 'jun',
  'jul', 'ago', 'set', 'out', 'nov', 'dez',
]

export const NOMES_MES_LONGO = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
]

/** @returns {string} YYYY-MM do mês atual */
export function mesAtualYYYYMM() {
  const agora = new Date()
  const y = agora.getFullYear()
  const m = String(agora.getMonth() + 1).padStart(2, '0')
  return `${y}-${m}`
}

/**
 * Aceita só YYYY-MM válido; senão usa o mês atual.
 * @param {unknown} valor
 * @returns {string}
 */
export function normalizarMesInicial(valor) {
  if (typeof valor !== 'string') return mesAtualYYYYMM()
  const match = /^(\d{4})-(\d{2})$/.exec(valor.trim())
  if (!match) return mesAtualYYYYMM()
  const ano = Number(match[1])
  const mes = Number(match[2])
  if (ano < 2000 || ano > 2100 || mes < 1 || mes > 12) return mesAtualYYYYMM()
  return `${match[1]}-${match[2]}`
}

/**
 * @param {string} mesInicial YYYY-MM
 * @param {number} indiceZeroBased 0 = mês inicial
 * @returns {{ ano: number, mes: number }}
 */
export function dataDoPeriodo(mesInicial, indiceZeroBased) {
  const base = normalizarMesInicial(mesInicial)
  const [anoStr, mesStr] = base.split('-')
  const total = Number(anoStr) * 12 + (Number(mesStr) - 1) + Math.max(0, indiceZeroBased)
  return {
    ano: Math.floor(total / 12),
    mes: (total % 12) + 1,
  }
}

/**
 * @param {string} mesInicial
 * @param {number} indiceZeroBased
 */
export function rotuloMesCurto(mesInicial, indiceZeroBased) {
  const { ano, mes } = dataDoPeriodo(mesInicial, indiceZeroBased)
  return `${NOMES_MES_CURTO[mes - 1]}/${ano}`
}

/**
 * @param {string} mesInicial
 * @param {number} indiceZeroBased
 */
export function rotuloMesLongo(mesInicial, indiceZeroBased) {
  const { ano, mes } = dataDoPeriodo(mesInicial, indiceZeroBased)
  return `${NOMES_MES_LONGO[mes - 1]} de ${ano}`
}

export function parametrosPadrao() {
  return {
    alunosIniciais: 15,
    novosPorMes: 3,
    mensalidadeAtuais: 280,
    mensalidadeNovos: 280,
    saidaAtuais: 1,
    saidaNovos: 1,
    horizonteMeses: 24,
    mesInicial: mesAtualYYYYMM(),
    despesasMensais: despesasMensaisPadrao(),
    investimentosIniciais: investimentosIniciaisPadrao(),
    taxasContabeis: taxasContabeisPadrao(),
    impostoReceitaPct: 6,
  }
}

function numeroSeguro(valor, fallback) {
  const n = Number(valor)
  return Number.isFinite(n) ? n : fallback
}

/** @param {unknown} linhas */
function normalizarLinhas(linhas) {
  if (!Array.isArray(linhas)) return null
  return linhas
    .map((item, index) => {
      if (!item || typeof item !== 'object') return null
      const raw = /** @type {{ id?: unknown, nome?: unknown, valor?: unknown }} */ (item)
      return {
        id: typeof raw.id === 'string' && raw.id ? raw.id : `restored-${index}`,
        nome: typeof raw.nome === 'string' ? raw.nome : '',
        valor: numeroSeguro(raw.valor, 0),
      }
    })
    .filter(Boolean)
}

/**
 * Mescla o que veio do cookie com os padrões (campos faltando não quebram a tela).
 * @param {unknown} salvo
 * @returns {ParametrosOrcamento}
 */
export function mesclarParametrosSalvos(salvo) {
  const base = parametrosPadrao()
  if (!salvo || typeof salvo !== 'object') return base

  const dados = /** @type {Record<string, unknown>} */ (salvo)
  const despesas = normalizarLinhas(dados.despesasMensais)
  const investimentos = normalizarLinhas(dados.investimentosIniciais)
  const taxas = normalizarLinhas(dados.taxasContabeis)

  return {
    alunosIniciais: numeroSeguro(dados.alunosIniciais, base.alunosIniciais),
    novosPorMes: numeroSeguro(dados.novosPorMes, base.novosPorMes),
    mensalidadeAtuais: numeroSeguro(dados.mensalidadeAtuais, base.mensalidadeAtuais),
    mensalidadeNovos: numeroSeguro(dados.mensalidadeNovos, base.mensalidadeNovos),
    saidaAtuais: numeroSeguro(dados.saidaAtuais, base.saidaAtuais),
    saidaNovos: numeroSeguro(dados.saidaNovos, base.saidaNovos),
    horizonteMeses: Math.round(numeroSeguro(dados.horizonteMeses, base.horizonteMeses)),
    mesInicial: normalizarMesInicial(dados.mesInicial ?? base.mesInicial),
    despesasMensais: despesas ?? base.despesasMensais,
    investimentosIniciais: investimentos ?? base.investimentosIniciais,
    taxasContabeis: taxas ?? base.taxasContabeis,
    impostoReceitaPct: numeroSeguro(dados.impostoReceitaPct, base.impostoReceitaPct),
  }
}

/** @returns {ParametrosOrcamento} */
export function carregarParametrosSalvos() {
  try {
    const raw = lerCookie(COOKIE_ORCAMENTO)
    if (!raw) return parametrosPadrao()
    return mesclarParametrosSalvos(JSON.parse(raw))
  } catch {
    return parametrosPadrao()
  }
}

/** @param {ParametrosOrcamento} params */
export function salvarParametros(params) {
  try {
    const payload = JSON.stringify({
      alunosIniciais: params.alunosIniciais,
      novosPorMes: params.novosPorMes,
      mensalidadeAtuais: params.mensalidadeAtuais,
      mensalidadeNovos: params.mensalidadeNovos,
      saidaAtuais: params.saidaAtuais,
      saidaNovos: params.saidaNovos,
      horizonteMeses: params.horizonteMeses,
      mesInicial: normalizarMesInicial(params.mesInicial),
      despesasMensais: params.despesasMensais,
      investimentosIniciais: params.investimentosIniciais,
      taxasContabeis: params.taxasContabeis,
      impostoReceitaPct: params.impostoReceitaPct,
    })
    // Cookies ~4KB; se passar, não grava e deixa o valor anterior.
    if (payload.length > 3500) return false
    gravarCookie(COOKIE_ORCAMENTO, payload, { maxAgeSeconds: COOKIE_MAX_AGE })
    return true
  } catch {
    return false
  }
}

/** @param {LinhaCusto[]} linhas */
export function somarLinhas(linhas) {
  return (linhas ?? []).reduce((acc, l) => acc + (Number(l.valor) || 0), 0)
}

/**
 * Aplica saída por quantidade (não fica negativo).
 * @param {number} quantidade
 * @param {number} saidaQtd
 */
export function aplicarSaida(quantidade, saidaQtd) {
  const q = Math.max(0, Number(quantidade) || 0)
  const saida = Math.max(0, Number(saidaQtd) || 0)
  return Math.max(0, q - saida)
}

/**
 * @param {ParametrosOrcamento} params
 * @returns {ResultadoProjecao}
 */
const LIMITE_BUSCA_RECUPERACAO = 120

export function projetarOrcamento(params) {
  const horizonte = Math.max(1, Math.min(60, Math.round(Number(params.horizonteMeses) || 24)))
  const alunosIniciais = Math.max(0, Number(params.alunosIniciais) || 0)
  const mensalidadeAtuais = Math.max(0, Number(params.mensalidadeAtuais) || 0)
  const mensalidadeNovos = Math.max(0, Number(params.mensalidadeNovos) || 0)
  const novosPorMes = Math.max(0, Number(params.novosPorMes) || 0)
  const saidaAtuais = Math.max(0, Number(params.saidaAtuais) || 0)
  const saidaNovos = Math.max(0, Number(params.saidaNovos) || 0)
  const custosFixos =
    somarLinhas(params.despesasMensais) + somarLinhas(params.taxasContabeis)
  const impostoReceitaPct = Math.max(0, Math.min(100, Number(params.impostoReceitaPct) || 0))
  const investimentoInicial = somarLinhas(params.investimentosIniciais)
  const mesInicial = normalizarMesInicial(params.mesInicial)
  const limiteBusca =
    investimentoInicial > 0
      ? Math.max(horizonte, LIMITE_BUSCA_RECUPERACAO)
      : horizonte

  let alunosAtuais = alunosIniciais
  let alunosNovos = 0

  /** @type {MesProjecao[]} */
  const meses = []
  let lucroAcumulado = 0
  let mesRecuperacao = null
  let rotuloRecuperacao = null

  for (let mes = 1; mes <= limiteBusca; mes += 1) {
    // 1) Saída do mês sobre a base do início do período
    alunosAtuais = aplicarSaida(alunosAtuais, saidaAtuais)
    alunosNovos = aplicarSaida(alunosNovos, saidaNovos)

    // 2) Quem já era "novo" no mês anterior passa a ser "atual"
    //    (paga mensalidade de atuais e usa a taxa de saída de atuais daqui pra frente)
    alunosAtuais += alunosNovos
    alunosNovos = 0

    // 3) Entrada de alunos novos neste mês
    alunosNovos = novosPorMes

    const aExibir = Math.round(alunosAtuais * 10) / 10
    const nExibir = Math.round(alunosNovos * 10) / 10
    const total = aExibir + nExibir

    const receita = alunosAtuais * mensalidadeAtuais + alunosNovos * mensalidadeNovos
    const imposto = receita * (impostoReceitaPct / 100)
    const custo = custosFixos + imposto
    const lucro = receita - custo
    lucroAcumulado += lucro

    let retornoPct = null
    if (investimentoInicial > 0) {
      retornoPct = ((lucroAcumulado - investimentoInicial) / investimentoInicial) * 100
    }

    if (mesRecuperacao == null && investimentoInicial > 0 && lucroAcumulado >= investimentoInicial) {
      mesRecuperacao = mes
      rotuloRecuperacao = rotuloMesCurto(mesInicial, mes - 1)
    }

    if (mes <= horizonte) {
      meses.push({
        mes,
        rotulo: rotuloMesCurto(mesInicial, mes - 1),
        rotuloLongo: rotuloMesLongo(mesInicial, mes - 1),
        alunosAtuais: aExibir,
        alunosNovos: nExibir,
        alunosTotal: Math.round(total * 10) / 10,
        receita,
        custo,
        imposto,
        lucro,
        lucroAcumulado,
        retornoPct,
      })
    } else if (mesRecuperacao != null) {
      break
    }
  }

  const primeiro = meses[0]
  const ultimo = meses[meses.length - 1]

  return {
    meses,
    custoMensal: primeiro?.custo ?? custosFixos,
    custosFixos,
    impostoReceitaPct,
    investimentoInicial,
    mesRecuperacao,
    rotuloRecuperacao,
    receitaMes1: primeiro?.receita ?? 0,
    lucroMes1: primeiro?.lucro ?? 0,
    receitaFinal: ultimo?.receita ?? 0,
    lucroFinal: ultimo?.lucro ?? 0,
  }
}

import { useEffect, useMemo, useRef, useState } from 'react'
import {
  createOrcamentoPilates,
  deleteOrcamentoPilates,
  getOrcamentoPilates,
  listOrcamentosPilates,
  updateOrcamentoPilates,
} from '../api/orcamentosPilates.js'
import { formatCurrency } from '../utils/imoveis.js'
import {
  carregarParametrosSalvos,
  criarIdLinha,
  mesclarParametrosSalvos,
  NOMES_MES_LONGO,
  normalizarMesInicial,
  parametrosPadrao,
  projetarOrcamento,
  salvarParametros,
  serializarParametros,
  somarLinhas,
  somarQuantidadeAlunos,
  somarReceitaGrupos,
} from '../utils/orcamentoPilates.js'

function parseNumero(valor) {
  if (valor === '' || valor == null) return 0
  const n = Number(String(valor).replace(',', '.'))
  return Number.isFinite(n) ? n : 0
}

/** Evita zero à esquerda: enquanto digita, o campo pode ficar vazio. Mantém as setinhas do type=number. */
function InputNumero({ id, className, value, onChange, min = 0, max, step = 1, 'aria-label': ariaLabel }) {
  const [focado, setFocado] = useState(false)
  const [texto, setTexto] = useState(() => (value === 0 ? '' : String(value ?? '')))

  useEffect(() => {
    if (!focado) setTexto(value === 0 || value == null ? '' : String(value))
  }, [value, focado])

  function limitar(n) {
    let v = Number.isFinite(n) ? n : 0
    if (min != null) v = Math.max(min, v)
    if (max != null) v = Math.min(max, v)
    return v
  }

  return (
    <input
      id={id}
      className={className}
      type="number"
      inputMode="decimal"
      aria-label={ariaLabel}
      min={min}
      max={max}
      step={step}
      value={focado ? texto : (value === 0 || value == null ? '' : value)}
      onFocus={(e) => {
        setFocado(true)
        setTexto(value === 0 || value == null ? '' : String(value))
        requestAnimationFrame(() => e.target.select())
      }}
      onChange={(e) => {
        const raw = e.target.value
        setTexto(raw)
        if (raw === '') {
          onChange(0)
          return
        }
        onChange(limitar(parseNumero(raw)))
      }}
      onBlur={() => {
        const n = limitar(parseNumero(texto))
        onChange(n)
        setTexto(n === 0 ? '' : String(n))
        setFocado(false)
      }}
    />
  )
}

function CampoNumero({ id, label, hint, value, onChange, min = 0, max, step = 1, prefix, suffix }) {
  return (
    <label className="orcamento-field" htmlFor={id}>
      <span className="orcamento-field__label">{label}</span>
      {hint ? <span className="orcamento-field__hint">{hint}</span> : null}
      <span className={`orcamento-field__control${prefix ? ' orcamento-field__control--moeda' : ''}`}>
        {prefix ? <span className="orcamento-field__prefix">{prefix}</span> : null}
        <InputNumero
          id={id}
          value={value}
          onChange={onChange}
          min={min}
          max={max}
          step={step}
        />
        {suffix ? <span className="orcamento-field__suffix">{suffix}</span> : null}
      </span>
    </label>
  )
}

function ListaEditavel({ titulo, descricao, linhas, onChange, placeholderNome, totalLabel = 'Total' }) {
  function atualizar(id, patch) {
    onChange(linhas.map((l) => (l.id === id ? { ...l, ...patch } : l)))
  }

  function remover(id) {
    onChange(linhas.filter((l) => l.id !== id))
  }

  function adicionar() {
    onChange([...linhas, { id: criarIdLinha(), nome: '', valor: 0 }])
  }

  const total = somarLinhas(linhas)

  return (
    <section className="orcamento-lista">
      <div className="orcamento-lista__head">
        <h2>{titulo}</h2>
        {descricao ? <p>{descricao}</p> : null}
      </div>
      <ul className="orcamento-lista__rows">
        {linhas.map((linha) => (
          <li key={linha.id} className="orcamento-lista__row">
            <input
              className="orcamento-lista__nome"
              type="text"
              value={linha.nome}
              placeholder={placeholderNome}
              aria-label="Nome do item"
              onChange={(e) => atualizar(linha.id, { nome: e.target.value })}
            />
            <label className="orcamento-lista__moeda">
              <span className="orcamento-lista__moeda-label">R$</span>
              <InputNumero
                className="orcamento-lista__valor"
                value={linha.valor}
                aria-label={`Valor em reais de ${linha.nome || 'item'}`}
                onChange={(valor) => atualizar(linha.id, { valor })}
                min={0}
                step={50}
              />
            </label>
            <button
              type="button"
              className="orcamento-lista__remove"
              aria-label={`Remover ${linha.nome || 'item'}`}
              onClick={() => remover(linha.id)}
            >
              −
            </button>
          </li>
        ))}
      </ul>
      <div className="orcamento-lista__total">
        <span>{totalLabel}</span>
        <strong>{formatCurrency(total)}</strong>
      </div>
      <button type="button" className="btn btn--secondary btn--small" onClick={adicionar}>
        + Adicionar item
      </button>
    </section>
  )
}

function ListaGruposAlunos({ grupos, onChange }) {
  function atualizar(id, patch) {
    onChange(grupos.map((g) => (g.id === id ? { ...g, ...patch } : g)))
  }

  function remover(id) {
    onChange(grupos.filter((g) => g.id !== id))
  }

  function adicionar() {
    onChange([
      ...grupos,
      { id: criarIdLinha(), nome: '', quantidade: 0, mensalidade: 0 },
    ])
  }

  const totalAlunos = somarQuantidadeAlunos(grupos)
  const totalReceita = somarReceitaGrupos(grupos)

  return (
    <section className="orcamento-lista">
      <div className="orcamento-lista__head">
        <h2>Grupos de alunos</h2>
        <p>Cada faixa tem sua quantidade e mensalidade. A receita mensal é a soma das faixas.</p>
      </div>
      <ul className="orcamento-lista__rows">
        {grupos.map((grupo) => (
          <li key={grupo.id} className="orcamento-lista__row orcamento-lista__row--grupo">
            <input
              className="orcamento-lista__nome"
              type="text"
              value={grupo.nome}
              placeholder="Ex.: plano antigo"
              aria-label="Nome do grupo"
              onChange={(e) => atualizar(grupo.id, { nome: e.target.value })}
            />
            <label className="orcamento-lista__qtd">
              <span className="orcamento-lista__qtd-label">Qtd</span>
              <InputNumero
                className="orcamento-lista__valor"
                value={grupo.quantidade}
                aria-label={`Quantidade de ${grupo.nome || 'grupo'}`}
                onChange={(quantidade) => atualizar(grupo.id, { quantidade })}
                min={0}
                step={1}
              />
            </label>
            <label className="orcamento-lista__moeda">
              <span className="orcamento-lista__moeda-label">R$</span>
              <InputNumero
                className="orcamento-lista__valor"
                value={grupo.mensalidade}
                aria-label={`Mensalidade de ${grupo.nome || 'grupo'}`}
                onChange={(mensalidade) => atualizar(grupo.id, { mensalidade })}
                min={0}
                step={10}
              />
            </label>
            <button
              type="button"
              className="orcamento-lista__remove"
              aria-label={`Remover ${grupo.nome || 'grupo'}`}
              onClick={() => remover(grupo.id)}
            >
              −
            </button>
          </li>
        ))}
      </ul>
      <div className="orcamento-lista__total orcamento-lista__total--stack">
        <div>
          <span>Total de alunos</span>
          <strong>{totalAlunos.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}</strong>
        </div>
        <div>
          <span>Receita mensal dos grupos</span>
          <strong>{formatCurrency(totalReceita)}</strong>
        </div>
      </div>
      <button type="button" className="btn btn--secondary btn--small" onClick={adicionar}>
        + Adicionar grupo
      </button>
    </section>
  )
}

function CardResumo({ label, value, destaque, tom }) {
  return (
    <div className={`orcamento-card${tom ? ` orcamento-card--${tom}` : ''}${destaque ? ' orcamento-card--destaque' : ''}`}>
      <span className="orcamento-card__value">{value}</span>
      <span className="orcamento-card__label">{label}</span>
    </div>
  )
}

function GraficoProjecao({ meses, investimentoInicial, mesRecuperacao, rotuloRecuperacao }) {
  const svgRef = useRef(null)
  const [hover, setHover] = useState(null)

  const width = 720
  const height = 220
  const pad = { top: 16, right: 14, bottom: 32, left: 52 }
  const innerW = width - pad.left - pad.right
  const lastIndex = Math.max(0, meses.length - 1)

  const valores = meses.flatMap((m) => [m.receita, m.custo, m.lucro, m.lucroAcumulado, investimentoInicial])
  const minY = valores.length ? Math.min(0, ...valores) : 0
  const maxY = valores.length ? Math.max(0, ...valores) : 1
  const span = maxY - minY || 1

  const x = (i) => pad.left + (i / Math.max(1, lastIndex)) * innerW
  const y = (v) => pad.top + ((maxY - v) / span) * (height - pad.top - pad.bottom)

  function linha(chave, cor) {
    if (!meses.length) return null
    const d = meses
      .map((m, i) => `${i === 0 ? 'M' : 'L'} ${x(i).toFixed(1)} ${y(m[chave]).toFixed(1)}`)
      .join(' ')
    return <path d={d} fill="none" stroke={cor} strokeWidth="2.5" strokeLinejoin="round" />
  }

  const ticks = 4
  const grid = Array.from({ length: ticks + 1 }, (_, i) => {
    const v = maxY - (span * i) / ticks
    return { v, y: y(v) }
  })

  const mesMarks = meses.length
    ? [0, Math.floor(lastIndex / 2), lastIndex].filter((v, i, arr) => arr.indexOf(v) === i)
    : []

  const recuperacaoNoGrafico =
    mesRecuperacao != null && mesRecuperacao >= 1 && mesRecuperacao <= meses.length

  function indiceDoPonteiro(clientX) {
    const svg = svgRef.current
    if (!svg || !meses.length) return 0
    const rect = svg.getBoundingClientRect()
    const px = ((clientX - rect.left) / rect.width) * width
    const ratio = (px - pad.left) / innerW
    return Math.max(0, Math.min(lastIndex, Math.round(ratio * lastIndex)))
  }

  function onMove(e) {
    if (!meses.length) return
    const i = indiceDoPonteiro(e.clientX)
    setHover({ i, x: x(i), mes: meses[i] })
  }

  if (!meses.length) return null

  const tooltipItens = hover
    ? [
        { nome: 'Receita', valor: hover.mes.receita, cor: '#2563eb' },
        { nome: 'Custo', valor: hover.mes.custo, cor: '#dc2626' },
        ...(hover.mes.imposto > 0
          ? [{ nome: 'Impostos (sobre receita)', valor: hover.mes.imposto, cor: '#ea580c' }]
          : []),
        { nome: 'Lucro do mês', valor: hover.mes.lucro, cor: '#16a34a' },
        { nome: 'Lucro acumulado', valor: hover.mes.lucroAcumulado, cor: '#7c3aed' },
        ...(investimentoInicial > 0
          ? [{ nome: 'Investimento inicial', valor: investimentoInicial, cor: '#f59e0b' }]
          : []),
      ]
    : []

  return (
    <div className="orcamento-chart">
      <div className="orcamento-chart__canvas">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label="Gráfico da projeção financeira"
          onMouseMove={onMove}
          onMouseLeave={() => setHover(null)}
        >
          {grid.map((g) => (
            <g key={g.v}>
              <line x1={pad.left} x2={width - pad.right} y1={g.y} y2={g.y} stroke="#e5eaf1" />
              <text x={pad.left - 8} y={g.y + 4} textAnchor="end" className="orcamento-chart__tick">
                {formatCurrencyCompacto(g.v)}
              </text>
            </g>
          ))}
          <line
            x1={pad.left}
            x2={width - pad.right}
            y1={y(0)}
            y2={y(0)}
            stroke="#94a3b8"
            strokeDasharray="4 4"
          />
          {investimentoInicial > 0 ? (
            <line
              x1={pad.left}
              x2={width - pad.right}
              y1={y(investimentoInicial)}
              y2={y(investimentoInicial)}
              stroke="#f59e0b"
              strokeDasharray="6 4"
              strokeWidth="1.5"
            />
          ) : null}
          {linha('receita', '#2563eb')}
          {linha('custo', '#dc2626')}
          {linha('lucro', '#16a34a')}
          {linha('lucroAcumulado', '#7c3aed')}
          {recuperacaoNoGrafico ? (() => {
            const xLinha = x(mesRecuperacao - 1)
            const yLabel = pad.top + 14
            const labelADireita = xLinha < width * 0.62
            const xTexto = labelADireita ? xLinha + 18 : xLinha - 18
            const xSeta = labelADireita ? xLinha + 5 : xLinha - 5
            const xPonta = labelADireita ? xLinha + 2 : xLinha - 2
            return (
              <g>
                <line
                  x1={xLinha}
                  x2={xLinha}
                  y1={pad.top}
                  y2={height - pad.bottom}
                  stroke="#059669"
                  strokeDasharray="3 3"
                />
                <line
                  x1={xPonta}
                  x2={xSeta}
                  y1={yLabel}
                  y2={yLabel}
                  stroke="#047857"
                  strokeWidth="1.5"
                />
                <polygon
                  points={
                    labelADireita
                      ? `${xPonta},${yLabel} ${xPonta + 6},${yLabel - 4} ${xPonta + 6},${yLabel + 4}`
                      : `${xPonta},${yLabel} ${xPonta - 6},${yLabel - 4} ${xPonta - 6},${yLabel + 4}`
                  }
                  fill="#047857"
                />
                <text
                  x={xTexto}
                  y={yLabel + 4}
                  textAnchor={labelADireita ? 'start' : 'end'}
                  className="orcamento-chart__label"
                >
                  Recupera o investimento
                </text>
              </g>
            )
          })() : null}
          {hover ? (
            <>
              <line
                x1={hover.x}
                x2={hover.x}
                y1={pad.top}
                y2={height - pad.bottom}
                stroke="#94a3b8"
                strokeWidth="1"
              />
              <circle cx={hover.x} cy={y(hover.mes.receita)} r="4" fill="#2563eb" />
              <circle cx={hover.x} cy={y(hover.mes.custo)} r="4" fill="#dc2626" />
              <circle cx={hover.x} cy={y(hover.mes.lucro)} r="4" fill="#16a34a" />
              <circle cx={hover.x} cy={y(hover.mes.lucroAcumulado)} r="4" fill="#7c3aed" />
            </>
          ) : null}
          {mesMarks.map((i) => (
            <text
              key={i}
              x={x(i)}
              y={height - 14}
              textAnchor="middle"
              className="orcamento-chart__tick"
            >
              {meses[i].rotulo}
            </text>
          ))}
        </svg>
        {hover ? (
          <div
            className="orcamento-chart__tooltip"
            style={{
              left: `${(hover.x / width) * 100}%`,
              transform: hover.i > meses.length * 0.65 ? 'translate(-100%, 0)' : 'translate(8px, 0)',
            }}
          >
            <strong>{hover.mes.rotuloLongo}</strong>
            <ul>
              {tooltipItens.map((item) => (
                <li key={item.nome}>
                  <span className="orcamento-chart__tooltip-swatch" style={{ background: item.cor }} />
                  <span>{item.nome}</span>
                  <span>{formatCurrency(item.valor)}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
      <ul className="orcamento-chart__legend">
        <li><span style={{ background: '#2563eb' }} /> Receita</li>
        <li><span style={{ background: '#dc2626' }} /> Custo</li>
        <li><span style={{ background: '#16a34a' }} /> Lucro do mês</li>
        <li><span style={{ background: '#7c3aed' }} /> Lucro acumulado</li>
        {investimentoInicial > 0 ? (
          <li><span className="orcamento-chart__swatch--dash" style={{ borderColor: '#f59e0b' }} /> Investimento inicial</li>
        ) : null}
        {rotuloRecuperacao ? (
          <li>
            <span className="orcamento-chart__swatch--dash" style={{ borderColor: '#059669' }} />
            Recupera investimento em {rotuloRecuperacao}
          </li>
        ) : null}
      </ul>
    </div>
  )
}

function formatCurrencyCompacto(value) {
  const abs = Math.abs(value)
  const sign = value < 0 ? '-' : ''
  if (abs >= 1_000_000) return `${sign}R$ ${(abs / 1_000_000).toFixed(1)} mi`
  if (abs >= 1_000) return `${sign}R$ ${(abs / 1_000).toFixed(abs >= 10_000 ? 0 : 1)} mil`
  return `${sign}R$ ${Math.round(abs)}`
}

function formatPercentual(value) {
  if (value == null || !Number.isFinite(value)) return '—'
  return `${value.toFixed(0)}%`
}

const ETAPAS = [
  { id: 'alunos', titulo: '1. Alunos' },
  { id: 'investimento', titulo: '2. Investimento' },
  { id: 'despesas', titulo: '3. Despesas' },
  { id: 'taxas', titulo: '4. Taxas' },
]

const ANOS_MES_INICIAL = Array.from({ length: 8 }, (_, i) => new Date().getFullYear() - 1 + i)

function formatarDataCurta(iso) {
  if (!iso) return ''
  const data = new Date(iso.includes('T') ? iso : `${iso.replace(' ', 'T')}Z`)
  if (Number.isNaN(data.getTime())) return iso
  return data.toLocaleString('pt-BR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export default function OrcamentoPilatesPage() {
  const [params, setParams] = useState(() => carregarParametrosSalvos())
  const [etapa, setEtapa] = useState(0)
  const [salvoId, setSalvoId] = useState(null)
  const [salvoNome, setSalvoNome] = useState('')
  const [modal, setModal] = useState(null) // 'salvar' | 'abrir' | null
  const [nomeSalvar, setNomeSalvar] = useState('')
  const [listaSalvos, setListaSalvos] = useState([])
  const [statusMsg, setStatusMsg] = useState('')
  const [erroMsg, setErroMsg] = useState('')
  const [busy, setBusy] = useState(false)

  const resultado = useMemo(() => projetarOrcamento(params), [params])

  useEffect(() => {
    salvarParametros(params)
  }, [params])

  function setCampo(campo, valor) {
    setParams((prev) => ({ ...prev, [campo]: valor }))
  }

  function fecharModal() {
    if (busy) return
    setModal(null)
    setErroMsg('')
  }

  async function abrirModalSalvar() {
    setErroMsg('')
    setStatusMsg('')
    setNomeSalvar(salvoNome || 'Orçamento Pilates')
    setModal('salvar')
  }

  async function abrirModalAbrir() {
    setErroMsg('')
    setStatusMsg('')
    setBusy(true)
    setModal('abrir')
    try {
      const lista = await listOrcamentosPilates()
      setListaSalvos(lista)
    } catch (err) {
      setErroMsg(err.message || 'Não foi possível listar os orçamentos')
      setListaSalvos([])
    } finally {
      setBusy(false)
    }
  }

  async function salvarNovo() {
    const nome = nomeSalvar.trim()
    if (!nome) {
      setErroMsg('Informe um nome para o orçamento')
      return
    }
    setBusy(true)
    setErroMsg('')
    try {
      const criado = await createOrcamentoPilates({
        nome,
        parametros: serializarParametros(params),
      })
      setSalvoId(criado.id)
      setSalvoNome(criado.nome)
      setModal(null)
      setStatusMsg(`Salvo: ${criado.nome}`)
    } catch (err) {
      setErroMsg(err.message || 'Falha ao salvar')
    } finally {
      setBusy(false)
    }
  }

  async function atualizarSalvo() {
    if (!salvoId) return
    const nome = nomeSalvar.trim() || salvoNome
    if (!nome) {
      setErroMsg('Informe um nome para o orçamento')
      return
    }
    setBusy(true)
    setErroMsg('')
    try {
      const atualizado = await updateOrcamentoPilates(salvoId, {
        nome,
        parametros: serializarParametros(params),
      })
      setSalvoId(atualizado.id)
      setSalvoNome(atualizado.nome)
      setModal(null)
      setStatusMsg(`Atualizado: ${atualizado.nome}`)
    } catch (err) {
      setErroMsg(err.message || 'Falha ao atualizar')
    } finally {
      setBusy(false)
    }
  }

  async function carregarSalvo(id) {
    setBusy(true)
    setErroMsg('')
    try {
      const item = await getOrcamentoPilates(id)
      setParams(mesclarParametrosSalvos(item.parametros))
      setSalvoId(item.id)
      setSalvoNome(item.nome)
      setModal(null)
      setStatusMsg(`Aberto: ${item.nome}`)
      setEtapa(0)
    } catch (err) {
      setErroMsg(err.message || 'Falha ao abrir orçamento')
    } finally {
      setBusy(false)
    }
  }

  async function excluirSalvo(id) {
    if (!window.confirm('Excluir este orçamento salvo?')) return
    setBusy(true)
    setErroMsg('')
    try {
      await deleteOrcamentoPilates(id)
      setListaSalvos((prev) => prev.filter((item) => item.id !== id))
      if (salvoId === id) {
        setSalvoId(null)
        setSalvoNome('')
      }
      setStatusMsg('Orçamento excluído')
    } catch (err) {
      setErroMsg(err.message || 'Falha ao excluir')
    } finally {
      setBusy(false)
    }
  }

  function iniciarNovo() {
    if (!window.confirm('Iniciar um orçamento novo com os valores padrão? As alterações não salvas serão perdidas.')) {
      return
    }
    setParams(parametrosPadrao())
    setSalvoId(null)
    setSalvoNome('')
    setEtapa(0)
    setModal(null)
    setErroMsg('')
    setStatusMsg('Novo orçamento com valores padrão')
  }

  const mesInicialLabel = resultado.meses[0]?.rotuloLongo ?? ''

  const textoRecuperacao = (() => {
    if (resultado.investimentoInicial <= 0) {
      return 'Sem investimento inicial informado'
    }
    if (resultado.rotuloRecuperacao) {
      return resultado.rotuloRecuperacao
    }
    return 'Não cobre neste cenário'
  })()

  return (
    <main className="main orcamento-page">
      <header className="orcamento-hero">
        <div>
          <p className="orcamento-hero__eyebrow">Studio de Pilates</p>
          <h1>Simulador de orçamento</h1>
          {salvoNome ? (
            <p className="orcamento-hero__salvo">Salvo no banco: {salvoNome}</p>
          ) : null}
        </div>
        <p>
          Preencha por etapas à esquerda. O resumo e o gráfico à direita atualizam na hora.
        </p>
        <div className="orcamento-hero__actions">
          <button type="button" className="btn btn--secondary btn--small" onClick={iniciarNovo}>
            Novo
          </button>
          <button type="button" className="btn btn--secondary btn--small" onClick={abrirModalAbrir}>
            Abrir
          </button>
          <button type="button" className="btn btn--primary btn--small" onClick={abrirModalSalvar}>
            Salvar
          </button>
        </div>
      </header>

      {statusMsg ? <p className="orcamento-feedback orcamento-feedback--ok">{statusMsg}</p> : null}

      <div className="orcamento-layout">
        <div className="orcamento-inputs">
          <nav className="orcamento-steps" aria-label="Etapas do orçamento">
            {ETAPAS.map((item, index) => (
              <button
                key={item.id}
                type="button"
                className={`orcamento-steps__btn${etapa === index ? ' orcamento-steps__btn--active' : ''}`}
                onClick={() => setEtapa(index)}
                aria-current={etapa === index ? 'step' : undefined}
              >
                {item.titulo}
              </button>
            ))}
          </nav>

          <div className="orcamento-step-panel">
            {etapa === 0 ? (
              <>
                <section className="orcamento-panel">
                  <h2>Período</h2>
                  <div className="orcamento-grid orcamento-grid--2">
                    <div className="orcamento-field">
                      <span className="orcamento-field__label">Mês inicial</span>
                      <div className="orcamento-field__date">
                        <label className="orcamento-field__sr" htmlFor="mes-inicial-mes">Mês</label>
                        <select
                          id="mes-inicial-mes"
                          value={Number(params.mesInicial.slice(5, 7))}
                          onChange={(e) => {
                            const mes = String(e.target.value).padStart(2, '0')
                            setCampo('mesInicial', normalizarMesInicial(`${params.mesInicial.slice(0, 4)}-${mes}`))
                          }}
                        >
                          {NOMES_MES_LONGO.map((nome, index) => (
                            <option key={nome} value={index + 1}>{nome}</option>
                          ))}
                        </select>
                        <label className="orcamento-field__sr" htmlFor="mes-inicial-ano">Ano</label>
                        <select
                          id="mes-inicial-ano"
                          value={Number(params.mesInicial.slice(0, 4))}
                          onChange={(e) => {
                            const ano = e.target.value
                            setCampo('mesInicial', normalizarMesInicial(`${ano}-${params.mesInicial.slice(5, 7)}`))
                          }}
                        >
                          {ANOS_MES_INICIAL.map((ano) => (
                            <option key={ano} value={ano}>{ano}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>
                </section>

                <ListaGruposAlunos
                  grupos={params.gruposAlunos}
                  onChange={(gruposAlunos) => setCampo('gruposAlunos', gruposAlunos)}
                />
              </>
            ) : null}

            {etapa === 1 ? (
              <ListaEditavel
                titulo="Investimento inicial"
                descricao="Gastos de uma vez no começo (reforma, mudança, etc.)."
                linhas={params.investimentosIniciais}
                onChange={(investimentosIniciais) => setCampo('investimentosIniciais', investimentosIniciais)}
                placeholderNome="Ex.: espelhos"
                totalLabel="Total do investimento"
              />
            ) : null}

            {etapa === 2 ? (
              <ListaEditavel
                titulo="Despesas mensais"
                descricao="Entram todo mês no custo (incluindo pró-labore)."
                linhas={params.despesasMensais}
                onChange={(despesasMensais) => setCampo('despesasMensais', despesasMensais)}
                placeholderNome="Ex.: limpeza"
                totalLabel="Total das despesas"
              />
            ) : null}

            {etapa === 3 ? (
              <>
                <ListaEditavel
                  titulo="Contabilidade e taxas"
                  descricao="Custos fixos mensais (ou mensalizados) de regularização do studio."
                  linhas={params.taxasContabeis}
                  onChange={(taxasContabeis) => setCampo('taxasContabeis', taxasContabeis)}
                  placeholderNome="Ex.: taxa municipal"
                  totalLabel="Total de taxas"
                />
                <section className="orcamento-panel">
                  <h2>Impostos sobre a receita</h2>
                  <p className="orcamento-panel__lead">
                    Para MEI/Simples, o mais realista é um percentual sobre o faturamento do mês
                    (não um valor fixo por aluno).
                  </p>
                  <CampoNumero
                    id="imposto-receita"
                    label="Impostos sobre a receita"
                    hint="Ex.: 6 = cerca de 6% da receita mensal"
                    value={params.impostoReceitaPct}
                    onChange={(v) => setCampo('impostoReceitaPct', v)}
                    max={100}
                    step={0.5}
                    suffix="%"
                  />
                </section>
              </>
            ) : null}
          </div>

          <div className="orcamento-step-nav">
            <button
              type="button"
              className="btn btn--secondary"
              disabled={etapa === 0}
              onClick={() => setEtapa((v) => Math.max(0, v - 1))}
            >
              Anterior
            </button>
            <button
              type="button"
              className="btn btn--primary"
              disabled={etapa >= ETAPAS.length - 1}
              onClick={() => setEtapa((v) => Math.min(ETAPAS.length - 1, v + 1))}
            >
              Próxima
            </button>
          </div>
        </div>

        <aside className="orcamento-results">
          <section className="orcamento-panel">
            <div className="orcamento-resumo-head">
              <h2>Resumo</h2>
              <CampoNumero
                id="horizonte"
                label="Meses na projeção"
                value={params.horizonteMeses}
                onChange={(v) => setCampo('horizonteMeses', Math.round(v))}
                min={3}
                max={60}
              />
            </div>
            <div className="orcamento-cards">
              <CardResumo
                label="Recupera investimento em"
                value={textoRecuperacao}
                destaque
                tom={resultado.rotuloRecuperacao ? 'lucro' : 'aviso'}
              />
              <CardResumo
                label="Investimento inicial"
                value={formatCurrency(resultado.investimentoInicial)}
              />
              <CardResumo
                label={`Receita em ${mesInicialLabel}`}
                value={formatCurrency(resultado.receitaMes1)}
              />
              <CardResumo
                label="Custo no 1º mês (fixos + impostos)"
                value={formatCurrency(resultado.custoMensal)}
                tom="custo"
              />
              <CardResumo
                label={`Lucro em ${mesInicialLabel}`}
                value={formatCurrency(resultado.lucroMes1)}
                tom={resultado.lucroMes1 >= 0 ? 'lucro' : 'custo'}
              />
            </div>
          </section>

          <section className="orcamento-panel">
            <h2>Projeção ao longo do tempo</h2>
            <GraficoProjecao
              meses={resultado.meses}
              investimentoInicial={resultado.investimentoInicial}
              mesRecuperacao={resultado.mesRecuperacao}
              rotuloRecuperacao={resultado.rotuloRecuperacao}
            />
          </section>
        </aside>
      </div>

      <section className="orcamento-panel orcamento-panel--wide">
        <h2>Tabela mês a mês</h2>
        <div className="orcamento-table-wrap">
          <table className="orcamento-table">
            <thead>
              <tr>
                <th>Mês</th>
                <th>Alunos</th>
                <th>Receita</th>
                <th>Custo</th>
                <th>Lucro</th>
                <th>Acumulado</th>
                <th>Retorno</th>
              </tr>
            </thead>
            <tbody>
              {resultado.meses.map((m) => (
                <tr
                  key={m.mes}
                  className={
                    resultado.mesRecuperacao === m.mes ? 'orcamento-table__row--payback' : undefined
                  }
                >
                  <td>{m.rotulo}</td>
                  <td>{m.alunosTotal.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}</td>
                  <td>{formatCurrency(m.receita)}</td>
                  <td>{formatCurrency(m.custo)}</td>
                  <td className={m.lucro >= 0 ? 'is-positive' : 'is-negative'}>
                    {formatCurrency(m.lucro)}
                  </td>
                  <td className={m.lucroAcumulado >= 0 ? 'is-positive' : 'is-negative'}>
                    {formatCurrency(m.lucroAcumulado)}
                  </td>
                  <td>
                    {resultado.investimentoInicial > 0
                      ? formatPercentual(m.retornoPct)
                      : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {modal === 'salvar' ? (
        <div className="modal-overlay" role="presentation" onClick={fecharModal}>
          <div
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="orcamento-salvar-titulo"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal__header">
              <div>
                <h2 id="orcamento-salvar-titulo">Salvar orçamento</h2>
                <p className="modal__subtitle">
                  Grava no banco todos os inputs (alunos, despesas, taxas e investimentos).
                </p>
              </div>
              <button type="button" className="modal__close" aria-label="Fechar" onClick={fecharModal}>
                ×
              </button>
            </div>
            <div className="modal__body">
              <label className="orcamento-field" htmlFor="orcamento-nome-salvar">
                <span className="orcamento-field__label">Nome</span>
                <span className="orcamento-field__control">
                  <input
                    id="orcamento-nome-salvar"
                    type="text"
                    value={nomeSalvar}
                    maxLength={120}
                    autoFocus
                    onChange={(e) => setNomeSalvar(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        if (salvoId) atualizarSalvo()
                        else salvarNovo()
                      }
                    }}
                  />
                </span>
              </label>
              {erroMsg ? <p className="orcamento-feedback orcamento-feedback--erro">{erroMsg}</p> : null}
            </div>
            <div className="modal__footer">
              <button type="button" className="btn btn--secondary" disabled={busy} onClick={fecharModal}>
                Cancelar
              </button>
              {salvoId ? (
                <button type="button" className="btn btn--secondary" disabled={busy} onClick={salvarNovo}>
                  Salvar como novo
                </button>
              ) : null}
              <button
                type="button"
                className="btn btn--primary"
                disabled={busy}
                onClick={salvoId ? atualizarSalvo : salvarNovo}
              >
                {busy ? 'Salvando…' : salvoId ? 'Atualizar' : 'Salvar'}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {modal === 'abrir' ? (
        <div className="modal-overlay" role="presentation" onClick={fecharModal}>
          <div
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="orcamento-abrir-titulo"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal__header">
              <div>
                <h2 id="orcamento-abrir-titulo">Abrir orçamento</h2>
                <p className="modal__subtitle">Escolha um cenário salvo no banco de dados.</p>
              </div>
              <button type="button" className="modal__close" aria-label="Fechar" onClick={fecharModal}>
                ×
              </button>
            </div>
            <div className="modal__body">
              {busy && listaSalvos.length === 0 ? (
                <p className="orcamento-feedback">Carregando…</p>
              ) : null}
              {!busy && listaSalvos.length === 0 && !erroMsg ? (
                <p className="orcamento-feedback">Nenhum orçamento salvo ainda.</p>
              ) : null}
              {erroMsg ? <p className="orcamento-feedback orcamento-feedback--erro">{erroMsg}</p> : null}
              {listaSalvos.length > 0 ? (
                <ul className="orcamento-salvos">
                  {listaSalvos.map((item) => (
                    <li key={item.id} className="orcamento-salvos__item">
                      <div>
                        <strong>{item.nome}</strong>
                        <span>Atualizado em {formatarDataCurta(item.updatedAt)}</span>
                      </div>
                      <div className="orcamento-salvos__actions">
                        <button
                          type="button"
                          className="btn btn--primary btn--small"
                          disabled={busy}
                          onClick={() => carregarSalvo(item.id)}
                        >
                          Abrir
                        </button>
                        <button
                          type="button"
                          className="btn btn--danger btn--small"
                          disabled={busy}
                          onClick={() => excluirSalvo(item.id)}
                        >
                          Excluir
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
            <div className="modal__footer">
              <button type="button" className="btn btn--secondary" disabled={busy} onClick={fecharModal}>
                Fechar
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  )
}

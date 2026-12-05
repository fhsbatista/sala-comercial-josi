#!/usr/bin/env node
/**
 * Build compacto-fresh-urls.txt from probe JSON + per-page listing order.
 * Probe JSON: array of { codigo, valid, url, pageHint }
 */
import fs from 'node:fs'
import { resolve } from 'node:path'

const ROOT = resolve(import.meta.dirname, '..')
const PROBE_PATH = resolve(ROOT, 'tmp/compacto-probe-results.json')
const OUT_PATH = resolve(ROOT, 'compacto-fresh-urls.txt')
const LISTING_BASE =
  'https://www.compactoimoveis.com.br/alugar/Sao-Jose-do-Rio-Preto/Comercial/Salao'

const PAGE_URLS = [
  LISTING_BASE,
  `${LISTING_BASE}?pag=2`,
  `${LISTING_BASE}?pag=3`,
  `${LISTING_BASE}?pag=4`,
  `${LISTING_BASE}?pag=5`,
  `${LISTING_BASE}?pag=6`,
  `${LISTING_BASE}?pag=7`,
]

/** @param {string} fotoUrl */
export function slugFromFotoUrl(fotoUrl) {
  const m = fotoUrl.match(/comercial-salao-([^/]+?)(?:-\d{2}-\d{2}-\d{4}|_[\d])/i)
  if (!m) return null
  return m[1]
    .split('-')
    .map((w) => (w.length <= 2 ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1)))
    .join('-')
    .replace(/Pica-pau/gi, 'Pica-pau')
}

/** @param {string} markdown */
export function parseProbeMarkdown(markdown, codigo) {
  if (!markdown || /404 Not Found|0 imóvel para locação/i.test(markdown)) {
    return { valid: false, codigo: String(codigo) }
  }
  if (!/Comercial\s+Sal[aã]o/i.test(markdown)) {
    return { valid: false, codigo: String(codigo) }
  }
  if (!/Aluguel\s+[\d.,]+/i.test(markdown)) {
    return { valid: false, codigo: String(codigo) }
  }
  const foto = markdown.match(/Page image:\s*(https:\S+)/)?.[1]
  const slug = foto ? slugFromFotoUrl(foto) : null
  const ref = markdown.match(/Ref(?:erência)?\.?\s*(\d+)/i)?.[1] ?? String(codigo)
  const url = slug
    ? `https://www.compactoimoveis.com.br/alugar/Sao-Jose-do-Rio-Preto/Comercial/Salao/${slug}/${ref}`
    : `https://www.compactoimoveis.com.br/alugar/Sao-Jose-do-Rio-Preto/Comercial/Salao/x/${ref}`
  return { valid: true, codigo: ref, url, slug }
}

function loadCompactoPages() {
  const text = fs.readFileSync(resolve(ROOT, 'compacto.txt'), 'utf8')
  const pages = []
  let current = null
  for (const line of text.split('\n')) {
    const pm = line.match(/^# Página (\d+)/)
    if (pm) {
      if (current) pages.push(current)
      current = { page: Number(pm[1]), urls: [] }
    }
    if (current && /^https:\/\//.test(line.trim())) {
      current.urls.push(line.trim().replace('/comprar/', '/alugar/'))
    }
  }
  if (current) pages.push(current)
  return pages
}

function main() {
  const probes = JSON.parse(fs.readFileSync(PROBE_PATH, 'utf8'))
  const validByCodigo = new Map()
  for (const p of probes) {
    if (p.valid && p.url) validByCodigo.set(p.codigo, p.url)
  }

  const compactoPages = loadCompactoPages()
  const today = new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })
  const lines = [
    `# Listagem: ${LISTING_BASE}`,
    `# Extraído em: ${today}`,
    `# Método paginação: WebFetch páginas 1–7 (?pag=N); URLs via probe Salao/x/{codigo} (listagem sem hrefs)`,
    '',
  ]

  const all = new Set()
  const perPageCounts = []

  for (let i = 0; i < PAGE_URLS.length; i++) {
    const pageNum = i + 1
    const pageUrl = PAGE_URLS[i]
    const legacy = compactoPages.find((p) => p.page === pageNum)
    const pageUrls = []
    if (legacy) {
      for (const u of legacy.urls) {
        if (!u.includes('/alugar/') || !u.includes('/Comercial/Salao/')) continue
        const cod = u.match(/\/(\d+)\/?$/)?.[1]
        const resolved = (cod && validByCodigo.get(cod)) || u
        pageUrls.push(resolved)
      }
    }
    const uniquePage = [...new Set(pageUrls)].sort()
    perPageCounts.push(uniquePage.length)
    lines.push(`# Página ${pageNum} — ${pageUrl} (${uniquePage.length} imóveis)`)
    for (const u of uniquePage) {
      lines.push(u)
      all.add(u)
    }
    lines.push('')
  }

  for (const [, url] of validByCodigo) {
    all.add(url)
  }

  lines.push(`# Total único: ${all.size} imóveis`)
  fs.writeFileSync(OUT_PATH, `${lines.join('\n')}\n`, 'utf8')
  console.log(`Wrote ${OUT_PATH}`)
  console.log(`Valid probes: ${validByCodigo.size}`)
  console.log(`Total único: ${all.size}`)
  console.log(`Per page: ${perPageCounts.join(', ')}`)
}

main()
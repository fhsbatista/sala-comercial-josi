#!/usr/bin/env node
/**
 * Sincroniza fotos de imóveis a partir das URLs dos anúncios.
 *
 * Uso:
 *   node scripts/sync-property-photos.mjs [--ids 828,738]
 *   node scripts/sync-property-photos.mjs --imobiliaria Compacto --fetch playwright \\
 *     --concurrency 2 --skip-existing --report compacto-photos-report.json
 */

import { writeFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { fetchListingHtml } from '../server/photos/fetchHtml.js'
import {
  closePlaywrightBrowser,
  fetchListingHtmlPlaywright,
} from '../server/photos/fetchHtmlPlaywright.js'
import { fetchListingHtmlFlareSolverr } from '../server/photos/fetchHtmlFlareSolverr.js'

const __dirname = dirname(fileURLToPath(import.meta.url))
const rootDir = resolve(__dirname, '..')

const argv = process.argv.slice(2)

function readFlag(name) {
  const idx = argv.indexOf(name)
  return idx >= 0 ? argv[idx + 1] : null
}

const idsArg = readFlag('--ids')
const imobiliaria = readFlag('--imobiliaria')
const fetchMode = readFlag('--fetch') ?? 'auto'
const concurrency = Math.max(1, Number(readFlag('--concurrency') ?? '2'))
const delayMs = Math.max(0, Number(readFlag('--delay-ms') ?? '300'))
const reportPath = readFlag('--report')
const skipExisting = argv.includes('--skip-existing')
const dryRun = argv.includes('--dry-run')

const ids = idsArg ? idsArg.split(',').map((v) => Number(v.trim())).filter(Boolean) : null

const SEED_PHOTOS = {
  828: [
    'https://axvliw1bcpyx.objectstorage.sa-vinhedo-1.oci.customer-oci.com/n/axvliw1bcpyx/b/ksi/o/1163/foto_/2021/12733/sao-jose-do-rio-preto-comercial-casa-comercial-jardim-palmeiras-07-01-2021_17-56-04-0.jpg',
  ],
  738: [
    'https://axvliw1bcpyx.objectstorage.sa-vinhedo-1.oci.customer-oci.com/n/axvliw1bcpyx/b/ksi/o/1163/foto_/2026/24009/sao-jose-do-rio-preto-comercial-sala-universitario-25-05-2026_09-46-31-6a1444a762aeb.webp',
  ],
}

process.env.DATABASE_PATH = process.env.DATABASE_PATH ?? resolve(rootDir, 'data/imoveis.sqlite')

const { getDb, closeDb } = await import('../server/db.js')
const { runMigrations } = await import('../server/migrate.js')
const { syncPhotosForProperty } = await import('../server/photos/sync.js')

/** @param {'auto' | 'http' | 'playwright' | 'flaresolverr'} mode */
async function createFetchHtml(mode) {
  if (mode === 'http') return fetchListingHtml

  if (mode === 'playwright') return fetchListingHtmlPlaywright

  if (mode === 'flaresolverr') return fetchListingHtmlFlareSolverr

  return async (url) => {
    try {
      return await fetchListingHtml(url, 2)
    } catch {
      try {
        return await fetchListingHtmlFlareSolverr(url)
      } catch {
        return fetchListingHtmlPlaywright(url)
      }
    }
  }
}

function loadRows(db) {
  if (ids?.length) {
    return db
      .prepare(
        `SELECT id, url, descricao, imobiliaria FROM properties WHERE id IN (${ids.map(() => '?').join(',')}) ORDER BY id`,
      )
      .all(...ids)
  }

  if (imobiliaria) {
    return db
      .prepare(
        `SELECT id, url, descricao, imobiliaria FROM properties
         WHERE imobiliaria = ? AND url IS NOT NULL AND url != '' ORDER BY id`,
      )
      .all(imobiliaria)
  }

  return db
    .prepare(
      `SELECT id, url, descricao, imobiliaria FROM properties WHERE url IS NOT NULL AND url != '' ORDER BY id`,
    )
    .all()
}

function filterSkipExisting(db, rows) {
  if (!skipExisting) return rows
  const hasPhoto = db.prepare(
    `SELECT 1 FROM property_photos WHERE property_id = ? LIMIT 1`,
  )
  return rows.filter((row) => !hasPhoto.get(row.id))
}

async function mapPool(items, limit, worker) {
  const results = []
  let index = 0

  async function runNext() {
    while (index < items.length) {
      const current = index
      index += 1
      results[current] = await worker(items[current], current)
    }
  }

  const runners = Array.from({ length: Math.min(limit, items.length) }, () => runNext())
  await Promise.all(runners)
  return results
}

function sleep(ms) {
  return new Promise((resolveSleep) => setTimeout(resolveSleep, ms))
}

async function main() {
  runMigrations(getDb())
  const db = getDb()

  const allRows = filterSkipExisting(db, loadRows(db))
  const fetchHtml = await createFetchHtml(/** @type {any} */ (fetchMode))

  console.log(
    `Sincronizando fotos: ${allRows.length} imóvel(is) | fetch=${fetchMode} | concurrency=${concurrency} | dryRun=${dryRun}`,
  )

  const startedAt = new Date().toISOString()
  const report = {
    startedAt,
    fetchMode,
    concurrency,
    imobiliaria: imobiliaria ?? null,
    total: allRows.length,
    results: [],
  }

  const results = await mapPool(allRows, concurrency, async (row) => {
    if (delayMs > 0) await sleep(delayMs)

    const seeds = SEED_PHOTOS[row.id] ?? []
    let photos = []
    let error = null

    try {
      if (dryRun) {
        const html = await fetchHtml(row.url)
        const { extractAndExpandPhotos } = await import('../server/photos/extract.js')
        photos = await extractAndExpandPhotos(html, row.url)
      } else {
        photos = await syncPhotosForProperty(row, { seedUrls: seeds, fetchHtml })
      }
    } catch (err) {
      error = err instanceof Error ? err.message : String(err)
    }

    const entry = {
      id: row.id,
      imobiliaria: row.imobiliaria,
      url: row.url,
      descricao: row.descricao?.slice(0, 80) ?? null,
      photoCount: photos.length,
      photos: photos.slice(0, 3),
      error,
    }

    report.results.push(entry)
    const status = error ? 'ERRO' : photos.length ? 'OK' : 'sem foto'
    console.log(`#${row.id} [${status}] ${photos.length} foto(s) — ${row.descricao?.slice(0, 55) ?? ''}`)
    if (error) console.log(`  ↳ ${error}`)

    return entry
  })

  report.finishedAt = new Date().toISOString()
  report.ok = results.filter((r) => r.photoCount > 0).length
  report.empty = results.filter((r) => !r.error && r.photoCount === 0).length
  report.errors = results.filter((r) => r.error).length

  console.log(`\nResumo: ${report.ok} com fotos, ${report.empty} sem foto, ${report.errors} erros`)

  if (reportPath) {
    const out = resolve(reportPath)
    writeFileSync(out, `${JSON.stringify(report, null, 2)}\n`, 'utf8')
    console.log(`Relatório: ${out}`)
  }

  await closePlaywrightBrowser()
  closeDb()
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(async (err) => {
    console.error(err)
    await closePlaywrightBrowser().catch(() => {})
    process.exit(1)
  })
}
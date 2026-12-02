#!/usr/bin/env node
/**
 * Aplica URLs-semente (já descobertas fora do fetch HTTP) e expande galeria na OCI.
 * Arquivo JSON: [{ "id": 31, "seeds": ["https://...-0.jpg"] }] ou { "31": ["https://..."] }
 *
 * Uso: node scripts/apply-photo-seeds.mjs compacto-photos-seeds.json
 */

import { readFileSync, writeFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const rootDir = resolve(__dirname, '..')
const inputPath = resolve(process.argv[2] ?? 'compacto-photos-seeds.json')
const reportPath = resolve(process.argv[3] ?? 'compacto-photos-seeds-report.json')

process.env.DATABASE_PATH = process.env.DATABASE_PATH ?? resolve(rootDir, 'data/imoveis.sqlite')

const { getDb, closeDb } = await import('../server/db.js')
const { runMigrations } = await import('../server/migrate.js')
const { expandSequentialGallery } = await import('../server/photos/extract.js')
const { replacePropertyPhotos } = await import('../server/photos/repository.js')

/** @returns {Map<number, string[]>} */
function loadSeedsFile(path) {
  const raw = JSON.parse(readFileSync(path, 'utf8'))
  const map = new Map()

  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (!item?.id || !item?.seeds?.length) continue
      map.set(Number(item.id), item.seeds)
    }
    return map
  }

  for (const [id, seeds] of Object.entries(raw)) {
    if (Array.isArray(seeds) && seeds.length) map.set(Number(id), seeds)
  }
  return map
}

async function main() {
  const seedsById = loadSeedsFile(inputPath)
  runMigrations(getDb())
  const db = getDb()

  const report = { inputPath, total: seedsById.size, results: [] }

  for (const [id, seeds] of seedsById) {
    const row = db.prepare('SELECT id, descricao, url FROM properties WHERE id = ?').get(id)
    if (!row) {
      report.results.push({ id, error: 'imóvel não encontrado' })
      continue
    }

    const expanded = new Set()
    for (const seed of seeds) {
      const urls = await expandSequentialGallery(seed)
      for (const u of urls) expanded.add(u)
    }
    const photoUrls = [...expanded]
    replacePropertyPhotos(db, id, photoUrls)

    report.results.push({
      id,
      descricao: row.descricao?.slice(0, 80) ?? null,
      photoCount: photoUrls.length,
    })
    console.log(`#${id} → ${photoUrls.length} foto(s)`)
  }

  report.ok = report.results.filter((r) => r.photoCount > 0).length
  writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8')
  console.log(`Relatório: ${reportPath} (${report.ok}/${report.total} com fotos)`)
  closeDb()
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => {
    console.error(err)
    process.exit(1)
  })
}
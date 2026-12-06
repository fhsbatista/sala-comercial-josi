#!/usr/bin/env node
/**
 * Atualiza latitude/longitude (e opcionalmente endereço/observações) de um imóvel no SQLite.
 * Uso: node scripts/set-property-coordinates.mjs --id 918 --lat -20.835 --lng -49.389 [--endereco "..."] [--observacoes "..."]
 */

import { resolve } from 'node:path'
import Database from 'better-sqlite3'

const args = process.argv.slice(2)

function readFlag(name) {
  const i = args.indexOf(name)
  if (i === -1) return null
  return args[i + 1] ?? null
}

const id = Number(readFlag('--id'))
const lat = Number(readFlag('--lat'))
const lng = Number(readFlag('--lng'))
const endereco = readFlag('--endereco')
const observacoes = readFlag('--observacoes')

if (!Number.isInteger(id) || id <= 0) {
  console.error('Informe --id inteiro positivo')
  process.exit(1)
}
if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
  console.error('Informe --lat e --lng numéricos')
  process.exit(1)
}

const dbPath = resolve(process.env.DATABASE_PATH ?? 'data/imoveis.sqlite')
const db = new Database(dbPath)

const existing = db.prepare('SELECT * FROM properties WHERE id = ?').get(id)
if (!existing) {
  console.error(`Imóvel ${id} não encontrado em ${dbPath}`)
  process.exit(1)
}

db.prepare(
  `UPDATE properties SET
    latitude = @latitude,
    longitude = @longitude,
    endereco = COALESCE(@endereco, endereco),
    observacoes = COALESCE(@observacoes, observacoes),
    updated_at = datetime('now')
  WHERE id = @id`,
).run({
  id,
  latitude: lat,
  longitude: lng,
  endereco,
  observacoes,
})

const row = db.prepare('SELECT id, endereco, latitude, longitude FROM properties WHERE id = ?').get(id)
db.close()
console.log(JSON.stringify(row, null, 2))
import { Router } from 'express'
import { getDb } from '../db.js'
import { validateOrcamentoPilatesInput } from '../validation/orcamentoPilates.js'

const router = Router()

const SELECT_LIST = `
  SELECT id, nome, created_at, updated_at
  FROM orcamentos_pilates
  ORDER BY datetime(updated_at) DESC, id DESC
`

const SELECT_BY_ID = `
  SELECT id, nome, parametros_json, created_at, updated_at
  FROM orcamentos_pilates
  WHERE id = ?
`

const NEXT_ID = `SELECT COALESCE(MAX(id), 0) + 1 AS nextId FROM orcamentos_pilates`

const INSERT = `
  INSERT INTO orcamentos_pilates (id, nome, parametros_json)
  VALUES (@id, @nome, @parametros_json)
`

const UPDATE = `
  UPDATE orcamentos_pilates
  SET nome = @nome,
      parametros_json = @parametros_json,
      updated_at = datetime('now')
  WHERE id = @id
`

const DELETE_BY_ID = `DELETE FROM orcamentos_pilates WHERE id = ?`

function parseId(raw) {
  const id = Number(raw)
  if (!Number.isInteger(id) || id <= 0) return null
  return id
}

function rowToSummary(row) {
  return {
    id: row.id,
    nome: row.nome,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

function rowToDetail(row) {
  let parametros
  try {
    parametros = JSON.parse(row.parametros_json)
  } catch {
    parametros = null
  }

  return {
    ...rowToSummary(row),
    parametros,
  }
}

router.get('/', (_req, res) => {
  const db = getDb()
  const rows = db.prepare(SELECT_LIST).all()
  res.json({ data: rows.map(rowToSummary) })
})

router.get('/:id', (req, res) => {
  const id = parseId(req.params.id)
  if (!id) return res.status(400).json({ error: 'ID inválido' })

  const row = getDb().prepare(SELECT_BY_ID).get(id)
  if (!row) return res.status(404).json({ error: 'Orçamento não encontrado' })

  const detail = rowToDetail(row)
  if (!detail.parametros) {
    return res.status(500).json({ error: 'Orçamento corrompido no banco' })
  }

  res.json({ data: detail })
})

router.post('/', (req, res) => {
  const validation = validateOrcamentoPilatesInput(req.body)
  if (!validation.ok) {
    return res.status(400).json({ error: 'Dados inválidos', fields: validation.fields })
  }

  const db = getDb()
  const nextId = db.prepare(NEXT_ID).get().nextId
  const parametrosJson = JSON.stringify(validation.data.parametros)

  db.prepare(INSERT).run({
    id: nextId,
    nome: validation.data.nome,
    parametros_json: parametrosJson,
  })

  const created = db.prepare(SELECT_BY_ID).get(nextId)
  res.status(201).json({ data: rowToDetail(created) })
})

router.put('/:id', (req, res) => {
  const id = parseId(req.params.id)
  if (!id) return res.status(400).json({ error: 'ID inválido' })

  const validation = validateOrcamentoPilatesInput(req.body)
  if (!validation.ok) {
    return res.status(400).json({ error: 'Dados inválidos', fields: validation.fields })
  }

  const db = getDb()
  const existing = db.prepare(SELECT_BY_ID).get(id)
  if (!existing) return res.status(404).json({ error: 'Orçamento não encontrado' })

  db.prepare(UPDATE).run({
    id,
    nome: validation.data.nome,
    parametros_json: JSON.stringify(validation.data.parametros),
  })

  const updated = db.prepare(SELECT_BY_ID).get(id)
  res.json({ data: rowToDetail(updated) })
})

router.delete('/:id', (req, res) => {
  const id = parseId(req.params.id)
  if (!id) return res.status(400).json({ error: 'ID inválido' })

  const db = getDb()
  const existing = db.prepare(SELECT_BY_ID).get(id)
  if (!existing) return res.status(404).json({ error: 'Orçamento não encontrado' })

  db.prepare(DELETE_BY_ID).run(id)
  res.status(204).send()
})

export default router

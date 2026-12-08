import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { describe, it, beforeEach, afterEach } from 'node:test'
import request from 'supertest'
import { resetDbForTests, closeDb } from '../server/db.js'
import { createApp } from '../server/app.js'

describe('API', () => {
  let dbPath
  let app

  beforeEach(() => {
    dbPath = path.join(os.tmpdir(), `imoveis-api-${Date.now()}-${Math.random()}.sqlite`)
    process.env.DATABASE_PATH = dbPath
    resetDbForTests(dbPath)
    app = createApp()
  })

  afterEach(() => {
    closeDb()
    if (fs.existsSync(dbPath)) fs.unlinkSync(dbPath)
    delete process.env.DATABASE_PATH
  })

  it('GET /api/properties returns empty list on fresh database', async () => {
    const res = await request(app).get('/api/properties')
    assert.equal(res.status, 200)
    assert.deepEqual(res.body.data, [])
  })

  it('GET /api/properties/:id returns property or 404', async () => {
    const missing = await request(app).get('/api/properties/1')
    assert.equal(missing.status, 404)
  })

  it('POST /api/properties creates new property', async () => {
    const res = await request(app)
      .post('/api/properties')
      .send({
        imobiliaria: 'Teste',
        descricao: 'Salão teste',
        bairro: 'Centro',
        endereco: 'Rua Teste, 100',
        areaM2: 50,
        aluguel: 2000,
        url: 'https://example.com/imovel',
        tipoUrl: 'individual',
        latitude: -20.8123,
        longitude: -49.3789,
      })

    assert.equal(res.status, 201)
    assert.equal(res.body.data.id, 1)
    assert.deepEqual(res.body.data.coordenadas, { lat: -20.8123, lng: -49.3789 })
  })

  it('POST rejects incomplete coordinates', async () => {
    const res = await request(app)
      .post('/api/properties')
      .send({
        imobiliaria: 'Teste',
        descricao: 'Salão teste',
        bairro: 'Centro',
        endereco: 'Rua Teste, 100',
        areaM2: 50,
        aluguel: 2000,
        url: 'https://example.com/imovel',
        tipoUrl: 'individual',
        latitude: -20.8123,
      })

    assert.equal(res.status, 400)
    assert.ok(res.body.fields.latitude)
    assert.ok(res.body.fields.longitude)
  })

  it('POST sets default status for busca links', async () => {
    const res = await request(app)
      .post('/api/properties')
      .send({
        imobiliaria: 'Teste',
        descricao: 'Salão teste',
        bairro: 'Centro',
        endereco: 'Centro',
        areaM2: 50,
        aluguel: 2000,
        url: 'https://example.com/busca',
        tipoUrl: 'busca',
      })

    assert.equal(res.status, 201)
    assert.equal(res.body.data.status, 'link de busca')
  })

  it('GET /api/config returns public config', async () => {
    const res = await request(app).get('/api/config')
    assert.equal(res.status, 200)
    assert.ok(res.body.data.referencia)
    assert.ok('loadCoordinates' in res.body.data)
  })

  it('POST accepts area below former 40 m² minimum', async () => {
    const res = await request(app)
      .post('/api/properties')
      .send({
        imobiliaria: 'Teste',
        descricao: 'Salão pequeno',
        bairro: 'Centro',
        endereco: 'Rua Teste, 100',
        areaM2: 20,
        aluguel: 900,
        url: 'https://example.com/imovel-pequeno',
        tipoUrl: 'individual',
      })

    assert.equal(res.status, 201)
    assert.equal(res.body.data.areaM2, 20)
    assert.equal(res.body.data.avaliacao, null)
  })

  it('PATCH /api/properties/:id updates coordinates and address', async () => {
    const created = await request(app)
      .post('/api/properties')
      .send({
        imobiliaria: 'Teste',
        descricao: 'Salão coords',
        bairro: 'Centro',
        endereco: 'Centro - São José do Rio Preto/SP',
        areaM2: 50,
        aluguel: 2000,
        url: 'https://example.com/coords',
        tipoUrl: 'individual',
      })

    const id = created.body.data.id

    const patched = await request(app)
      .patch(`/api/properties/${id}`)
      .send({
        latitude: -20.8354698,
        longitude: -49.3890384,
        endereco: 'Rua Dionísio Ferreira, 508 - Jardim Walkíria - São José do Rio Preto/SP',
        observacoes: 'Coordenadas: endereço exato geocodificado (Nominatim)',
      })

    assert.equal(patched.status, 200)
    assert.deepEqual(patched.body.data.coordenadas, {
      lat: -20.8354698,
      lng: -49.3890384,
    })
    assert.equal(
      patched.body.data.endereco,
      'Rua Dionísio Ferreira, 508 - Jardim Walkíria - São José do Rio Preto/SP',
    )

    const half = await request(app)
      .patch(`/api/properties/${id}`)
      .send({ latitude: -20.83 })
    assert.equal(half.status, 400)
  })

  it('PATCH /api/properties/:id/avaliacao updates evaluation state', async () => {
    const created = await request(app)
      .post('/api/properties')
      .send({
        imobiliaria: 'Teste',
        descricao: 'Salão avaliação',
        bairro: 'Centro',
        endereco: 'Rua Teste, 100',
        areaM2: 50,
        aluguel: 2000,
        url: 'https://example.com/avaliacao',
        tipoUrl: 'individual',
      })

    const id = created.body.data.id

    const gostei = await request(app)
      .patch(`/api/properties/${id}/avaliacao`)
      .send({ avaliacao: 'gostei' })

    assert.equal(gostei.status, 200)
    assert.equal(gostei.body.data.avaliacao, 'gostei')

    const fetched = await request(app).get(`/api/properties/${id}`)
    assert.equal(fetched.body.data.avaliacao, 'gostei')

    const descartado = await request(app)
      .patch(`/api/properties/${id}/avaliacao`)
      .send({ avaliacao: 'descartado' })
    assert.equal(descartado.status, 200)
    assert.equal(descartado.body.data.avaliacao, 'descartado')

    const neutro = await request(app)
      .patch(`/api/properties/${id}/avaliacao`)
      .send({ avaliacao: null })
    assert.equal(neutro.status, 200)
    assert.equal(neutro.body.data.avaliacao, null)

    const invalid = await request(app)
      .patch(`/api/properties/${id}/avaliacao`)
      .send({ avaliacao: 'yes' })
    assert.equal(invalid.status, 400)

    const missing = await request(app)
      .patch('/api/properties/9999/avaliacao')
      .send({ avaliacao: 'gostei' })
    assert.equal(missing.status, 404)
  })

  it('DELETE /api/properties/:id removes property or returns 404', async () => {
    const created = await request(app)
      .post('/api/properties')
      .send({
        imobiliaria: 'Teste',
        descricao: 'Salão para excluir',
        bairro: 'Centro',
        endereco: 'Rua Teste, 100',
        areaM2: 50,
        aluguel: 2000,
        url: 'https://example.com/excluir',
        tipoUrl: 'individual',
      })

    const id = created.body.data.id
    const deleted = await request(app).delete(`/api/properties/${id}`)
    assert.equal(deleted.status, 200)
    assert.equal(deleted.body.data.id, id)

    const missing = await request(app).get(`/api/properties/${id}`)
    assert.equal(missing.status, 404)

    const notFound = await request(app).delete('/api/properties/9999')
    assert.equal(notFound.status, 404)
  })

  it('CRUD /api/orcamentos-pilates saves and loads budget parameters', async () => {
    const parametros = {
      gruposAlunos: [
        { id: 'g1', nome: 'Plano A', quantidade: 12, mensalidade: 300 },
        { id: 'g2', nome: 'Plano B', quantidade: 4, mensalidade: 250 },
      ],
      horizonteMeses: 18,
      mesInicial: '2026-03',
      despesasMensais: [{ id: 'd1', nome: 'Aluguel', valor: 3500 }],
      investimentosIniciais: [{ id: 'i1', nome: 'Reforma', valor: 10000 }],
      taxasContabeis: [{ id: 't1', nome: 'Contador', valor: 400 }],
      impostoReceitaPct: 6,
    }

    const empty = await request(app).get('/api/orcamentos-pilates')
    assert.equal(empty.status, 200)
    assert.deepEqual(empty.body.data, [])

    const created = await request(app)
      .post('/api/orcamentos-pilates')
      .send({ nome: 'Cenário base', parametros })
    assert.equal(created.status, 201)
    assert.equal(created.body.data.nome, 'Cenário base')
    assert.equal(created.body.data.parametros.gruposAlunos[0].quantidade, 12)
    assert.equal(created.body.data.parametros.despesasMensais[0].nome, 'Aluguel')

    const id = created.body.data.id
    const listed = await request(app).get('/api/orcamentos-pilates')
    assert.equal(listed.status, 200)
    assert.equal(listed.body.data.length, 1)
    assert.equal(listed.body.data[0].id, id)
    assert.equal(listed.body.data[0].nome, 'Cenário base')

    const fetched = await request(app).get(`/api/orcamentos-pilates/${id}`)
    assert.equal(fetched.status, 200)
    assert.equal(fetched.body.data.parametros.gruposAlunos[1].mensalidade, 250)

    const updated = await request(app)
      .put(`/api/orcamentos-pilates/${id}`)
      .send({
        nome: 'Cenário revisado',
        parametros: {
          ...parametros,
          gruposAlunos: [{ id: 'g1', nome: 'Plano A', quantidade: 20, mensalidade: 300 }],
        },
      })
    assert.equal(updated.status, 200)
    assert.equal(updated.body.data.nome, 'Cenário revisado')
    assert.equal(updated.body.data.parametros.gruposAlunos[0].quantidade, 20)

    const fromLegacy = await request(app)
      .post('/api/orcamentos-pilates')
      .send({
        nome: 'Legado migrado',
        parametros: {
          alunosIniciais: 15,
          mensalidadeAtuais: 280,
          horizonteMeses: 12,
          mesInicial: '2026-01',
          despesasMensais: [{ id: 'd1', nome: 'Aluguel', valor: 1000 }],
          investimentosIniciais: [],
          taxasContabeis: [],
          impostoReceitaPct: 0,
        },
      })
    assert.equal(fromLegacy.status, 201)
    assert.equal(fromLegacy.body.data.parametros.gruposAlunos.length, 1)
    assert.equal(fromLegacy.body.data.parametros.gruposAlunos[0].quantidade, 15)
    assert.equal(fromLegacy.body.data.parametros.gruposAlunos[0].mensalidade, 280)
    assert.equal(fromLegacy.body.data.parametros.alunosIniciais, undefined)

    const invalid = await request(app)
      .post('/api/orcamentos-pilates')
      .send({ nome: '', parametros })
    assert.equal(invalid.status, 400)

    const deleted = await request(app).delete(`/api/orcamentos-pilates/${id}`)
    assert.equal(deleted.status, 204)

    const missing = await request(app).get(`/api/orcamentos-pilates/${id}`)
    assert.equal(missing.status, 404)
  })
})

import test from 'node:test'
import assert from 'node:assert/strict'
import {
  aplicarSaida,
  mesclarParametrosSalvos,
  projetarOrcamento,
  rotuloMesCurto,
  rotuloMesLongo,
  somarLinhas,
} from '../src/utils/orcamentoPilates.js'

test('aplicarSaida reduz pela quantidade', () => {
  assert.equal(aplicarSaida(100, 10), 90)
  assert.equal(aplicarSaida(20, 0), 20)
  assert.equal(aplicarSaida(10, 100), 0)
  assert.equal(aplicarSaida(3, 5), 0)
})

test('somarLinhas ignora valores inválidos', () => {
  assert.equal(
    somarLinhas([
      { id: '1', nome: 'A', valor: 100 },
      { id: '2', nome: 'B', valor: 50.5 },
      { id: '3', nome: 'C', valor: NaN },
    ]),
    150.5,
  )
})

test('projetarOrcamento calcula payback e receita do mês 1', () => {
  const resultado = projetarOrcamento({
    alunosIniciais: 10,
    novosPorMes: 0,
    mensalidadeAtuais: 200,
    mensalidadeNovos: 100,
    saidaAtuais: 0,
    saidaNovos: 0,
    horizonteMeses: 12,
    mesInicial: '2026-01',
    despesasMensais: [{ id: '1', nome: 'Aluguel', valor: 1000 }],
    investimentosIniciais: [{ id: '1', nome: 'Reforma', valor: 3000 }],
    taxasContabeis: [],
    impostoReceitaPct: 0,
  })

  // Mês 1: 10 alunos * 200 = 2000; custo 1000; lucro 1000
  assert.equal(resultado.receitaMes1, 2000)
  assert.equal(resultado.lucroMes1, 1000)
  assert.equal(resultado.custoMensal, 1000)
  assert.equal(resultado.investimentoInicial, 3000)
  assert.equal(resultado.mesRecuperacao, 3)
  assert.equal(resultado.rotuloRecuperacao, 'mar/2026')
  assert.equal(resultado.meses.length, 12)
})

test('imposto percentual entra no custo do mês', () => {
  const resultado = projetarOrcamento({
    alunosIniciais: 10,
    novosPorMes: 0,
    mensalidadeAtuais: 200,
    mensalidadeNovos: 200,
    saidaAtuais: 0,
    saidaNovos: 0,
    horizonteMeses: 3,
    mesInicial: '2026-01',
    despesasMensais: [{ id: '1', nome: 'Aluguel', valor: 500 }],
    investimentosIniciais: [],
    taxasContabeis: [{ id: '1', nome: 'Contador', valor: 100 }],
    impostoReceitaPct: 10,
  })

  // receita 2000; imposto 200; custos fixos 600; custo 800; lucro 1200
  assert.equal(resultado.receitaMes1, 2000)
  assert.equal(resultado.meses[0].imposto, 200)
  assert.equal(resultado.custoMensal, 800)
  assert.equal(resultado.lucroMes1, 1200)
})

test('mesclarParametrosSalvos restaura números e linhas', () => {
  const mesclado = mesclarParametrosSalvos({
    alunosIniciais: 22,
    novosPorMes: 4,
    mesInicial: '2026-03',
    saidaAtuais: 2,
    saidaNovos: 1,
    impostoReceitaPct: 8,
    despesasMensais: [{ id: 'x', nome: 'Aluguel', valor: 4000 }],
    taxasContabeis: [{ id: 'y', nome: 'Contador', valor: 350 }],
  })
  assert.equal(mesclado.alunosIniciais, 22)
  assert.equal(mesclado.novosPorMes, 4)
  assert.equal(mesclado.mesInicial, '2026-03')
  assert.equal(mesclado.saidaAtuais, 2)
  assert.equal(mesclado.saidaNovos, 1)
  assert.equal(mesclado.impostoReceitaPct, 8)
  assert.equal(mesclado.despesasMensais.length, 1)
  assert.equal(mesclado.taxasContabeis[0].valor, 350)
  assert.ok(mesclado.mensalidadeAtuais > 0)
  assert.ok(mesclado.investimentosIniciais.length > 0)
})

test('receita usa todos os alunos informados', () => {
  const resultado = projetarOrcamento({
    alunosIniciais: 60,
    novosPorMes: 3,
    mensalidadeAtuais: 270,
    mensalidadeNovos: 290,
    saidaAtuais: 0,
    saidaNovos: 0,
    horizonteMeses: 12,
    mesInicial: '2026-01',
    despesasMensais: [],
    investimentosIniciais: [],
    taxasContabeis: [],
    impostoReceitaPct: 0,
  })

  // 60*270 + 3*290 = 17070
  assert.equal(resultado.receitaMes1, 17070)
  assert.equal(resultado.meses[0].alunosAtuais, 60)
  assert.equal(resultado.meses[0].alunosNovos, 3)
})

test('rótulos de mês seguem o mês inicial', () => {
  assert.equal(rotuloMesCurto('2026-11', 0), 'nov/2026')
  assert.equal(rotuloMesCurto('2026-11', 2), 'jan/2027')
  assert.equal(rotuloMesLongo('2026-11', 1), 'dezembro de 2026')

  const resultado = projetarOrcamento({
    alunosIniciais: 10,
    novosPorMes: 0,
    mensalidadeAtuais: 200,
    mensalidadeNovos: 200,
    saidaAtuais: 0,
    saidaNovos: 0,
    horizonteMeses: 3,
    mesInicial: '2026-11',
    despesasMensais: [],
    investimentosIniciais: [],
    taxasContabeis: [],
    impostoReceitaPct: 0,
  })
  assert.equal(resultado.meses[0].rotulo, 'nov/2026')
  assert.equal(resultado.meses[1].rotulo, 'dez/2026')
  assert.equal(resultado.meses[2].rotuloLongo, 'janeiro de 2027')
})

test('atuais e novos evoluem separados mês a mês', () => {
  const resultado = projetarOrcamento({
    alunosIniciais: 60,
    novosPorMes: 1,
    mensalidadeAtuais: 270,
    mensalidadeNovos: 290,
    saidaAtuais: 1,
    saidaNovos: 0,
    horizonteMeses: 3,
    mesInicial: '2026-01',
    despesasMensais: [],
    investimentosIniciais: [],
    taxasContabeis: [],
    impostoReceitaPct: 0,
  })

  assert.equal(resultado.meses[0].alunosAtuais, 59)
  assert.equal(resultado.meses[0].alunosNovos, 1)
  assert.equal(resultado.meses[1].alunosAtuais, 58)
  assert.equal(resultado.meses[1].alunosNovos, 2)
  assert.equal(resultado.meses[2].alunosAtuais, 57)
  assert.equal(resultado.meses[2].alunosNovos, 3)
})

test('saída de novos afeta a base do mês seguinte', () => {
  const semSaida = projetarOrcamento({
    alunosIniciais: 0,
    novosPorMes: 10,
    mensalidadeAtuais: 100,
    mensalidadeNovos: 100,
    saidaAtuais: 0,
    saidaNovos: 0,
    horizonteMeses: 3,
    despesasMensais: [],
    investimentosIniciais: [],
    taxasContabeis: [],
    impostoReceitaPct: 0,
  })

  const comSaida = projetarOrcamento({
    alunosIniciais: 0,
    novosPorMes: 10,
    mensalidadeAtuais: 100,
    mensalidadeNovos: 100,
    saidaAtuais: 0,
    saidaNovos: 5,
    horizonteMeses: 3,
    despesasMensais: [],
    investimentosIniciais: [],
    taxasContabeis: [],
    impostoReceitaPct: 0,
  })

  assert.ok(comSaida.meses[1].alunosTotal < semSaida.meses[1].alunosTotal)
  assert.ok(comSaida.meses[2].receita < semSaida.meses[2].receita)
})

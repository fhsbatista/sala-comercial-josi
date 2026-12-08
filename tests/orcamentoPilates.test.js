import test from 'node:test'
import assert from 'node:assert/strict'
import {
  mesclarParametrosSalvos,
  migrarGruposAlunosLegados,
  projetarOrcamento,
  rotuloMesCurto,
  rotuloMesLongo,
  somarLinhas,
  somarQuantidadeAlunos,
  somarReceitaGrupos,
} from '../src/utils/orcamentoPilates.js'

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

test('migrarGruposAlunosLegados cria um grupo a partir do formato antigo', () => {
  const grupos = migrarGruposAlunosLegados({
    alunosIniciais: 60,
    mensalidadeAtuais: 270,
  })
  assert.equal(grupos.length, 1)
  assert.equal(grupos[0].nome, 'Alunos atuais')
  assert.equal(grupos[0].quantidade, 60)
  assert.equal(grupos[0].mensalidade, 270)
})

test('migrarGruposAlunosLegados preserva grupos novos', () => {
  const grupos = migrarGruposAlunosLegados({
    alunosIniciais: 10,
    mensalidadeAtuais: 100,
    gruposAlunos: [
      { id: 'g1', nome: 'Plano A', quantidade: 8, mensalidade: 300 },
      { id: 'g2', nome: 'Plano B', quantidade: 4, mensalidade: 250 },
    ],
  })
  assert.equal(grupos.length, 2)
  assert.equal(grupos[0].quantidade, 8)
  assert.equal(somarReceitaGrupos(grupos), 8 * 300 + 4 * 250)
})

test('legado alunosIniciais+mensalidadeAtuais gera mesma receita no mês 1', () => {
  const mesclado = mesclarParametrosSalvos({
    alunosIniciais: 60,
    mensalidadeAtuais: 270,
    horizonteMeses: 3,
    mesInicial: '2026-01',
    despesasMensais: [],
    investimentosIniciais: [],
    taxasContabeis: [],
    impostoReceitaPct: 0,
  })
  assert.equal(mesclado.gruposAlunos.length, 1)
  assert.equal(mesclado.gruposAlunos[0].quantidade, 60)
  assert.equal(mesclado.gruposAlunos[0].mensalidade, 270)

  const resultado = projetarOrcamento(mesclado)
  assert.equal(resultado.receitaMes1, 16200)
  assert.equal(resultado.meses[0].alunosTotal, 60)
})

test('dois grupos somam receita corretamente', () => {
  const resultado = projetarOrcamento({
    gruposAlunos: [
      { id: '1', nome: 'A', quantidade: 10, mensalidade: 200 },
      { id: '2', nome: 'B', quantidade: 5, mensalidade: 300 },
    ],
    horizonteMeses: 3,
    mesInicial: '2026-01',
    despesasMensais: [{ id: '1', nome: 'Aluguel', valor: 1000 }],
    investimentosIniciais: [],
    taxasContabeis: [],
    impostoReceitaPct: 0,
  })

  // 10*200 + 5*300 = 3500; custo 1000; lucro 2500
  assert.equal(somarQuantidadeAlunos([
    { quantidade: 10 }, { quantidade: 5 },
  ]), 15)
  assert.equal(resultado.receitaMes1, 3500)
  assert.equal(resultado.custoMensal, 1000)
  assert.equal(resultado.lucroMes1, 2500)
  assert.equal(resultado.meses[0].alunosTotal, 15)
  assert.equal(resultado.meses[1].receita, 3500)
  assert.equal(resultado.meses[2].lucroAcumulado, 7500)
})

test('projetarOrcamento calcula payback com receita constante', () => {
  const resultado = projetarOrcamento({
    gruposAlunos: [{ id: '1', nome: 'Atuais', quantidade: 10, mensalidade: 200 }],
    horizonteMeses: 12,
    mesInicial: '2026-01',
    despesasMensais: [{ id: '1', nome: 'Aluguel', valor: 1000 }],
    investimentosIniciais: [{ id: '1', nome: 'Reforma', valor: 3000 }],
    taxasContabeis: [],
    impostoReceitaPct: 0,
  })

  // receita 2000; custo 1000; lucro 1000 → payback mês 3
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
    gruposAlunos: [{ id: '1', nome: 'Atuais', quantidade: 10, mensalidade: 200 }],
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

test('mesclarParametrosSalvos restaura grupos e linhas', () => {
  const mesclado = mesclarParametrosSalvos({
    mesInicial: '2026-03',
    impostoReceitaPct: 8,
    gruposAlunos: [{ id: 'g', nome: 'Faixa 1', quantidade: 22, mensalidade: 290 }],
    despesasMensais: [{ id: 'x', nome: 'Aluguel', valor: 4000 }],
    taxasContabeis: [{ id: 'y', nome: 'Contador', valor: 350 }],
  })
  assert.equal(mesclado.mesInicial, '2026-03')
  assert.equal(mesclado.impostoReceitaPct, 8)
  assert.equal(mesclado.gruposAlunos[0].quantidade, 22)
  assert.equal(mesclado.despesasMensais.length, 1)
  assert.equal(mesclado.taxasContabeis[0].valor, 350)
  assert.ok(mesclado.investimentosIniciais.length > 0)
})

test('rótulos de mês seguem o mês inicial', () => {
  assert.equal(rotuloMesCurto('2026-11', 0), 'nov/2026')
  assert.equal(rotuloMesCurto('2026-11', 2), 'jan/2027')
  assert.equal(rotuloMesLongo('2026-11', 1), 'dezembro de 2026')

  const resultado = projetarOrcamento({
    gruposAlunos: [{ id: '1', nome: 'Atuais', quantidade: 10, mensalidade: 200 }],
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

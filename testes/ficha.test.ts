import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { lerArquivo, lerTexto, planilhaDoGoogle, porPosicao } from '../src/lib/arquivos'
import { ex } from '../src/lib/base'
import { interpretar, lerLinha, lerQuando, montarFicha, palpite, type Linha } from '../src/lib/ficha'
import { mover, noDia, previstos, semanaDoCiclo } from '../src/lib/agenda'
import type { Estado } from '../src/estado'
import { avaliar } from '../src/lib/progresso'
import type { Perfil } from '../src/lib/plano'

const perfil: Perfil = { objetivo: 'musculo', modo: 'musculacao', nivel: 2, flexoes: 12, barras: 3, dias: [1, 3, 5], minutos: 60, equip: ['maquina'], dores: [], restrito: false, sexo: 'male', hora: '18:00' }
const abrir = async (n: string) => interpretar(await lerArquivo(new File([readFileSync(`e2e/fichas/${n}`)], n), () => {}))
const curto = (l: Linha) => [l.nome, l.s, l.lo, l.hi, l.kg, l.r]
const texto = (t: string) => interpretar(lerTexto(t))
const erroDe = (b: BlobPart, n: string) => lerArquivo(new File([b], n), () => {}).then(() => '', (e: Error) => e.message)

test('Excel: abas viram dias, e "8-12" que o Excel trocou por data volta a ser repetição', async () => {
  const f = await abrir('ficha.xlsx')
  expect(f.dias.map((d) => d.nome)).toEqual(['Treino A', 'Treino B'])
  expect(f.dias[0].linhas.map(curto)).toEqual([['Supino reto', 4, 8, 12, 60, 90], ['Crucifixo máquina', 3, 12, 12, null, 60], ['Tríceps corda', 3, 10, 12, 25, 60], ['Prancha', 3, 30, 30, null, null]])
  expect(f.dias[1].linhas.map(curto)[0]).toEqual(['Puxada frente', 4, 10, 10, 50, null])
})
test('Word: texto corrido e tabela no mesmo arquivo', async () => {
  const f = await abrir('ficha.docx')
  expect(f.dias.map((d) => d.nome)).toEqual(['TREINO A – Peito', 'Treino B: Pernas'])
  expect(f.dias.flatMap((d) => d.linhas.map(curto))).toEqual([['Supino inclinado com halteres', 3, 10, 10, 22.5, null], ['Flexão de braço', 3, null, null, null, null], ['Leg press 45', 4, 12, 12, null, null], ['Cadeira extensora', 3, 15, 15, null, null]])
})
test('texto solto: os jeitos comuns de escrever uma ficha', () => {
  const casos: [string, (string | number | null)[]][] = [
    ['1) Supino reto 4x8-10 60kg desc. 90s', ['Supino reto', 4, 8, 10, 60, 90]], ['- Agachamento livre: 3 séries de 12 repetições', ['Agachamento livre', 3, 12, 12, null, null]],
    ['Prancha 3 x 1 min', ['Prancha', 3, 60, 60, null, null]], ['Esteira 20 min', ['Esteira', 1, 1200, 1200, null, null]], ['Rosca direta - 3x12/10/8 - 20 kg - intervalo 1 min', ['Rosca direta', 3, 8, 12, 20, 60]],
    ['Puxada frente 4 10 40', ['Puxada frente', 4, 10, 10, 40, null]], ['3x10 Supino reto', ['Supino reto', 3, 10, 10, null, null]], ['Supino 4x10 (60s)', ['Supino', 4, 10, 10, null, 60]], ['Flexão 3xmáx', ['Flexão', 3, null, null, null, null]],
  ]
  for (const [t, quer] of casos) expect(curto(lerLinha(t)), t).toEqual(quer)
})
test('dias da semana, nome numa linha e séries na outra, dupla e lixo em volta', () => {
  const f = texto('Aluno: João\nInício 10/01/2026\n\nSegunda-feira\nSupino reto\n4x10\nPuxada frente + Crucifixo 3x12\nObs: beber água\nTerça\nLeg press 4x12')
  expect(f.dias.map((d) => [d.nome, d.linhas.map((l) => l.nome)])).toEqual([['Segunda', ['Supino reto', 'Puxada frente', 'Crucifixo']], ['Terça', ['Leg press']]])
  expect(f.dias[0].linhas.map((l) => !!l.sup)).toEqual([false, true, false])
  expect(texto('olá\ntudo bem?').dias).toEqual([])
})
test('dias lado a lado em colunas e coluna de dia', () => {
  expect(texto('Segunda\t\tQuarta\t\nExercício\tSéries\tExercício\tSéries\nSupino reto\t4x10\tLeg press\t3x12').dias.map((d) => [d.nome, d.linhas.map(curto)])).toEqual([['Segunda', [['Supino reto', 4, 10, 10, null, null]]], ['Quarta', [['Leg press', 3, 12, 12, null, null]]]])
  expect(texto('Treino;Exercício;Séries;Reps\nA;Supino reto;3;10\n;Crucifixo;3;12\nB;Leg press;4;12').dias.map((d) => [d.nome, d.linhas.length])).toEqual([['A', 2], ['B', 1]])
})
test('nomes de academia chegam ao exercício certo', () => {
  const quer: Record<string, string> = { 'Supino reto': 'barbell-bench-press', 'Leg press 45°': 'machine-leg-press', 'Puxador frente': 'lat-pulldown', 'Terra': 'barbell-deadlift', 'Gêmeos sentado': 'machine-seated-calf-raise', 'Prancha': 'front-plank-on-elbows', 'Bicicleta': 'upright-stationary-bike', 'Mesa flexora': 'lying-leg-curl', 'Desenv. halter': 'dumbbell-seated-overhead-press', 'Crucifixo máquina': 'machine-pec-fly', 'Elev. lateral': 'dumbbell-lateral-raise' }
  expect(Object.fromEntries(Object.keys(quer).map((n) => [n, palpite(n).id]))).toEqual(quer)
  expect(palpite('Zumbido qualquer').id).toBeNull()
})
test('vira treino com carga inicial, e o exercício importado progride', () => {
  const f = texto('Treino A\nSupino reto 3x8-10 60 kg\nPrancha 3x30s\nSupino reto 2x5\nZumbido 3x10')
  const { dias, cargas } = montarFicha(f, (i, k) => palpite(f.dias[i].linhas[k].nome).id, perfil)
  expect(dias[0].itens.map((i) => [ex(i.ex).id, i.s, i.lo, i.hi])).toEqual([['barbell-bench-press', 3, 8, 10], ['front-plank-on-elbows', 3, 30, 30]])
  expect(cargas).toEqual({ 'barbell-bench-press': 60 })
  const [sup, pra] = dias[0].itens
  expect(avaliar(sup, [[10, 60], [10, 60], [10, 60]], undefined, perfil).carga.kg).toBe(62.5)
  expect(avaliar(pra, [[30, 0], [30, 0], [30, 0]], undefined, perfil).item.hi).toBe(40)
})
test('arquivo errado explica o que fazer', async () => {
  expect(await erroDe(new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0, 0]), 'x.doc')).toContain('.docx')
  expect(await erroDe(new Uint8Array([1, 0, 2, 0]), 'x.bin')).toContain('Não conheço')
  expect(await erroDe('PK\x03\x04quebrado', 'x.xlsx')).toContain('incompleto')
})
test('posição no papel vira linha e coluna; link do Google', () => {
  expect(porPosicao([{ x: 200, y: 11, w: 10, h: 10, t: '4' }, { x: 0, y: 10, w: 40, h: 10, t: 'Supino' }, { x: 43, y: 10, w: 30, h: 10, t: 'reto' }, { x: 0, y: 40, w: 20, h: 10, t: 'fim' }])).toEqual([['Supino reto', '4'], ['fim']])
  expect(planilhaDoGoogle(' https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/edit#gid=0 ')).toBe('1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms')
  expect(planilhaDoGoogle('https://exemplo.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUq')).toBeNull()
})

const H = '2026-12-30' // quarta
const cal = (t: string | [string, string[][]][]) => { const f = interpretar(typeof t === 'string' ? lerTexto(t) : t.map(([nome, linhas]) => ({ nome, linhas })), [1, 3, 5], H); return { f, l: f.dias.map((d) => [d.nome, d.quando]) } }
test('semana completa: cada treino no dia que a ficha manda', () => {
  expect(cal('Segunda-feira - Peito\nSupino 4x10\nTerça: Costas\nPuxada frente 4x10\nQuarta: descanso\nQui\nLeg press 4x12\nSábado e domingo\nEsteira 30 min').l).toEqual([['Peito', [[0, 1]]], ['Costas', [[0, 2]]], ['Quinta', [[0, 4]]], ['Sábado e Domingo', [[0, 6], [0, 0]]]])
  expect(cal('Treino A (segunda e quinta)\nSupino 4x10\nTreino B - ter/sex\nLeg press 4x12').l).toEqual([['Treino A', [[0, 1], [0, 4]]], ['Treino B', [[0, 2], [0, 5]]]])
  expect(cal('Segunda a sexta\nPrancha 3x30s').l).toEqual([[expect.any(String), [[0, 1], [0, 2], [0, 3], [0, 4], [0, 5]]]])
  expect(cal('Segunda: Supino 4x10, Crucifixo 3x12\nTerça: Leg press 4x12').f.dias.map((d) => [d.quando, d.linhas.length])).toEqual([[[[0, 1]], 2], [[[0, 2]], 1]])
})
test('divisão numa parte e exercícios em outra', () => {
  expect(cal('Segunda: Treino A\nQuarta: Treino B\nSexta: Treino A\n\nTreino A - Peito\nSupino 4x10\nTreino B - Pernas\nLeg press 4x12').l).toEqual([['Treino A - Peito', [[0, 1], [0, 5]]], ['Treino B - Pernas', [[0, 3]]]])
})
test('mês completo: semanas escritas, abas, coluna e grade', () => {
  const quer = [['Segunda', [[1, 1]]], ['Quinta', [[1, 4]]], ['Segunda', [[2, 1]]], ['Quinta', [[2, 4]]]]
  expect(cal('Semana 1\nSegunda\nSupino 3x12\nQuinta\nLeg press 3x12\nSemana 2\nSegunda\nSupino 4x10\nQuinta\nLeg press 4x10').l).toEqual(quer)
  const aba = (n: string): [string, string[][]] => [n, [['Segunda'], ['Supino', '3x12'], ['Quinta'], ['Leg press', '3x12']]]
  expect(cal([aba('Semana 1'), aba('Semana 2')]).l).toEqual(quer)
  expect(cal([['Plan1', [['Semana', 'Dia', 'Exercício', 'Séries', 'Reps'], ['1', 'Segunda', 'Supino', '3', '12'], ['', '', 'Crucifixo', '3', '12'], ['', 'Quinta', 'Leg press', '3', '12'], ['2', 'Segunda', 'Supino', '4', '10'], ['', 'Quinta', 'Leg press', '4', '10']]]]).l).toEqual(quer)
  // Grade de calendário: uma linha por semana, os exercícios dentro da célula.
  expect(cal([['Plan1', [['Seg', 'Qui'], ['Supino 3x12\nCrucifixo 3x12', 'Leg press 3x12\nPrancha 3x30s'], ['Supino 4x10\nCrucifixo 3x10', 'Descanso']]]]).f.dias.map((d) => [d.quando, d.linhas.length])).toEqual([[[[1, 1]], 2], [[[1, 4]], 2], [[[2, 1]], 2]])
  // Grade só com o nome do treino, descrito em outra aba.
  expect(cal([['Calendário', [['Segunda', 'Quarta'], ['Treino A', 'Treino B'], ['Treino B', 'Treino A']]], ['Treino A', [['Supino', '4x10']]], ['Treino B', [['Leg press', '4x12']]]]).l).toEqual([['Treino A', [[1, 1], [2, 3]]], ['Treino B', [[1, 3], [2, 1]]]])
})
test('mês por data e por número do dia', () => {
  const { f, l } = cal('04/01/2027 - Peito\nSupino 4x10\n06/01/2027\nLeg press 4x10\n11/01/2027 - Peito\nSupino 5x8')
  expect(l).toEqual([['Peito', [[1, 1]]], ['Quarta', [[1, 3]]], ['Peito', [[2, 1]]]])
  expect(f.inicio).toBe('2027-01-04')
  expect(cal('01/12/2026\nSupino 4x10\n08/12/2026\nSupino 4x8').f).toMatchObject({ dias: [{ quando: [[1, 2]] }, { quando: [[2, 2]] }] })
  expect(cal('01/12/2026\nSupino 4x10').f.inicio).toBeUndefined()
  expect(cal('Dia 1\nSupino 4x10\nDia 3\nLeg press 4x10\nDia 8\nSupino 4x8\nDia 28\nEsteira 30 min').l.map((x) => x[1])).toEqual([[[1, 1]], [[1, 3]], [[2, 1]], [[4, 0]]])
  // Até seis treinos numerados continuam em fila: "Dia 1" costuma ser só o nome.
  expect(cal('Dia 1\nSupino 4x10\nDia 2\nLeg press 4x10').l).toEqual([['Dia 1', undefined], ['Dia 2', undefined]])
  expect(lerQuando('Sexta 01/01', H)).toMatchObject({ dias: [5], data: '2027-01-01' })
})
test('semana sem dia escrito usa os dias em que a pessoa treina', () => {
  expect(cal('Semana 1\nTreino A\nSupino 4x10\nTreino B\nLeg press 4x10\nSemana 2\nTreino A\nSupino 4x8').l).toEqual([['Treino A', [[1, 1]]], ['Treino B', [[1, 3]]], ['Treino A', [[2, 1]]]])
})
test('agenda: dia fixo, ciclo do mês, começo no futuro e troca de lugar', () => {
  const { f } = cal('Semana 1\nSegunda - Um\nSupino 4x10\nQuarta - Dois\nLeg press 4x10\nSemana 2\nSegunda - Três\nSupino 4x8')
  const { dias } = montarFicha(f, (i, k) => palpite(f.dias[i].linhas[k].nome).id, perfil)
  const e = { perfil, plano: dias, inicio: '2026-12-28', agenda: {}, log: [], prox: 0 } as unknown as Estado
  const nomes = (x: Estado, de: string, n: number) => [...previstos(x, de, n)].flatMap(([d, y]) => (y.tipo === 'plano' ? [`${d.slice(5)} ${y.dia.nome}`] : []))
  expect(nomes(e, '2026-12-28', 21)).toEqual(['12-28 Um', '12-30 Dois', '01-04 Três', '01-11 Um', '01-13 Dois'])
  expect(semanaDoCiclo(e, '2027-01-12')).toBe(1)
  expect(noDia({ ...e, inicio: '2027-01-04' }, '2026-12-30')).toBe(-1)
  // Adiantou o de quarta na terça: quarta vira descanso.
  expect(nomes({ ...e, log: [{ d: '2026-12-29', nome: 'Dois', tipo: 'treino', ex: [] }] } as unknown as Estado, '2026-12-30', 5)).toEqual([])
  expect(mover(dias, 0, 0, 3).map((d) => d.quando)).toEqual([[[1, 3]], [[1, 1]], [[2, 1]]])
})

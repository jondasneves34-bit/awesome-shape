import { expect, test } from 'vitest'
import type { Sessao } from '../src/estado'
import { classificar, comoTreino, emComum, ganha, lerNumeros, melhorSerie, numerosDe, valorDe } from '../src/lib/placar'
import type { Serie } from '../src/lib/progresso'

const s = (d: string, ex: [string, Serie[]][], x: Partial<Sessao> = {}): Sessao => ({ d, tipo: 'treino', nome: 'Empurrar', cor: 'vermelha', min: 40, ex: ex.map(([id, l]) => ({ id, s: l })), ...x })
const H = '2026-12-30' // quarta
const log = [
  s('2026-11-30', [['barbell-bench-press', [[8, 50]]]]),
  s('2026-12-21', [['barbell-bench-press', [[8, 60]]], ['front-plank-on-elbows', [[45, 0]]]]),
  s('2026-12-28', [['barbell-bench-press', [[10, 60], [5, 70]]], ['push-up', [[12, 0]]]]),
  s('2026-12-29', [['cat-camel', [[60, 0]]]], { tipo: 'mobilidade', min: 5 }),
]

test('soma a semana e o mês; mobilidade e segundos não viram repetição', () => {
  const n = numerosDe({ log }, H)
  expect(n.semana).toEqual({ de: '2026-12-28', dias: 1, kg: 950, reps: 27, min: 40, rec: 1 })
  expect(n.mes).toEqual({ de: '2026-12', dias: 2, kg: 1430, reps: 35, min: 80, rec: 2 })
  expect(n.marcas[0]).toEqual(['barbell-bench-press', 5, 70])
  expect(n.ultimo).toMatchObject({ d: '2026-12-28', kg: 950 })
  expect(numerosDe({ log: [] }, H)).toMatchObject({ ultimo: null, marcas: [] })
  // O servidor aceita até 8 KB; o pior caso precisa caber com folga.
  expect(JSON.stringify(n)).not.toMatch(/peso|corpo/)
})
test('semana que passou vale zero; quem não compara fica sem número', () => {
  const n = numerosDe({ log }, H)
  expect(valorDe(n, 4, 'kg', 'semana', H)).toBe(950)
  expect(valorDe(n, 4, 'kg', 'semana', '2027-01-04')).toBe(0)
  expect(valorDe(n, 4, 'dias', 'mes', '2027-01-04')).toBe(0)
  expect([valorDe(null, 4, 'kg', 'mes', H), valorDe(null, 4, 'seguidos', 'mes', H)]).toEqual([null, 4])
})
test('empate divide o lugar e quem não compara fica por último', () => {
  const l = [['a', null], ['b', 5], ['c', 9], ['d', 5], ['e', 0]].map(([quem, valor]) => ({ quem, valor: valor as number | null }))
  expect(classificar(l).map((x) => [x.quem, x.lugar])).toEqual([['c', 1], ['b', 2], ['d', 2], ['e', 4], ['a', 0]])
})
test('compara o mesmo exercício pela força, não só pelo peso', () => {
  expect(melhorSerie([[10, 60], [1, 75], [8, 0]])).toEqual([10, 60])
  expect([ganha([10, 60], [1, 75]), ganha([8, 50], [8, 60]), ganha([12, 0], [12, 0]), ganha([20, 0], [12, 0])]).toEqual([1, -1, 0, 1])
  const n = numerosDe({ log }, H)
  expect(emComum(n, { ...n, marcas: [['push-up', 20, 0], ['lat-pulldown', 10, 50]] })).toEqual([{ id: 'push-up', eu: [12, 0], outro: [20, 0] }])
})
test('números de outra pessoa são conferidos', () => {
  const n = lerNumeros({ semana: { de: 5, kg: '9e99', dias: -3 }, marcas: [['nada', 1, 1], ['push-up', 'x', 1e9], 7], ultimo: { d: '<b>', ex: [] } })!
  expect(n.semana).toEqual({ de: '5', dias: 0, kg: 1e7, reps: 0, min: 0, rec: 0 })
  expect(n.marcas).toEqual([['push-up', 0, 1000]])
  expect(n.ultimo).toBeNull()
  expect(['', null, 3].map(lerNumeros)).toEqual([null, null, null])
})
test('treino feito vira treino para o amigo', () => expect(comoTreino(log[2]).itens[0]).toEqual({ ex: 'barbell-bench-press', s: 2, lo: 5, hi: 10, r: 90, rir: 2 }))

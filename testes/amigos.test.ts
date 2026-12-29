import { expect, test } from 'vitest'
import { receber, resumo, sequenciaDe, type Pessoa } from '../src/lib/amigos'
import type { Sessao } from '../src/estado'

const log = (...ds: string[]) => ds.map((d) => ({ d }) as Sessao)
const base = { seguros: [], presilhas: 0, recorde: 5 }

test('a sequência vale até o dia seguinte, mais um dia por presilha', () => {
  const r = resumo({ ...base, log: log('2026-12-27', '2026-12-28') }, '2026-12-28')
  expect(r).toEqual({ sequencia: 2, recorde: 5, vale_ate: '2026-12-29', treinou_em: '2026-12-28' })
  expect(resumo({ ...base, presilhas: 2, log: log('2026-12-28') }, '2026-12-28').vale_ate).toBe('2026-12-31')
  // A presilha já gasta segura o dia 28; a que sobrou segura mais um.
  expect(resumo({ ...base, presilhas: 1, seguros: ['2026-12-28'], log: log('2026-12-27') }, '2026-12-29').vale_ate).toBe('2026-12-30')
  expect(resumo({ ...base, log: log('2026-12-20') }, '2026-12-28')).toMatchObject({ sequencia: 0, vale_ate: null, treinou_em: '2026-12-20' })
  const p = { sequencia: 2, vale_ate: '2026-12-29' } as Pessoa
  expect([sequenciaDe(p, '2026-12-29'), sequenciaDe(p, '2026-12-30')]).toEqual([2, 0])
})

test('treino recebido: descarta o que não existe e segura os exageros', () => {
  const d = receber({ nome: 'x'.repeat(90), cor: 'azul', itens: [{ ex: 'push-up', s: 1e9, lo: 50, hi: 12, r: -5, rir: 'a' }, { ex: 'push-up' }, { ex: 'nao-existe' }, null] })!
  expect(d.nome).toHaveLength(40)
  expect(d.itens).toEqual([{ ex: 'push-up', s: 8, lo: 12, hi: 12, r: 0, rir: 0 }])
  expect(receber({ nome: 'a', cor: 'azul', itens: 'oi' })).toBeNull()
  expect(receber({ nome: 'a', cor: 'azul', itens: [{ ex: 'nao-existe' }] })).toBeNull()
})

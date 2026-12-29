import { expect, test } from 'vitest'
import type { Estado, Sessao } from '../src/estado'
import { TODOS_AVISOS } from '../src/lib/avisos'
import { baseDe, juntar, marca, paraCopia, type Base } from '../src/lib/copia'
import type { Dia, Perfil } from '../src/lib/plano'
import { FERRO } from '../src/lib/treino'

const PERFIL: Perfil = { modo: 'musculacao', objetivo: 'musculo', nivel: 2, flexoes: 12, barras: 3, dias: [1, 3, 5], minutos: 45, equip: ['barra'], dores: ['punho'], sexo: 'male', hora: '18:00', restrito: false }
const dia = (nome: string): Dia => ({ nome, cor: 'azul', itens: [{ ex: 'push-up', s: 3, lo: 8, hi: 12, r: 90, rir: 2 }] })
const s = (d: string, nome = 'A', kg = 0): Sessao => ({ d, tipo: 'treino', nome, cor: 'azul', min: 30, ex: [{ id: 'push-up', s: [[10, kg]] }] })
const e = (x: Partial<Estado> = {}): Estado => ({ v: 1, perfil: PERFIL, plano: [dia('Plano')], prox: 0, meus: [], cargas: {}, log: [], seguros: [], presilhas: 0, recorde: 0, voltas: 0, aulas: [], ativa: null, agenda: {}, pesos: [{ d: '2026-12-01', kg: 83.7 }], meta: { kg: 80, de: 84 } as Estado['meta'], desafios: null, quadros: ['fogo'], tema: 'escuro', ferro: FERRO, esforco: false, leve: null, proprios: [], comparar: true, trazido: false, guardados: {}, inicio: '', eu: { nome: 'Ana', visual: 1, foto: '' }, vista: 'um', avisos: TODOS_AVISOS, ...x })
/** Ida e volta pelo servidor, com as chaves em outra ordem. */
const rede = (x: Estado) => JSON.parse(JSON.stringify(paraCopia(x)), (_, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).reverse()) : v)) as ReturnType<typeof paraCopia>
const junta = (l: Estado, r: Estado, b: Estado | null) => ({ ...l, ...juntar(l, rede(r), b && (JSON.parse(JSON.stringify(baseDe(rede(b)))) as Base)) })
const nomes = (x: Estado) => x.log.map((y) => `${y.d.slice(-2)}${y.nome}`)

test('peso, meta, dores, saúde e aparência não saem do aparelho', () => {
  const t = JSON.stringify(paraCopia(e({ perfil: { ...PERFIL, restrito: true } })))
  for (const x of ['83.7', 'pesos', 'meta', 'punho', '"restrito":true', 'Ana', 'escuro', 'comparar']) expect(t, x).not.toContain(x)
  expect(marca({ a: 1, b: undefined, c: [1, { x: 2, y: 3 }] })).toBe(marca({ c: [1, { y: 3, x: 2 }], a: 1 }))
})

test('os dois treinaram longe da internet: ficam os dois treinos, em ordem', () => {
  const b = e({ log: [s('2026-12-01')] })
  const j = junta({ ...b, log: [...b.log, s('2026-12-05', 'L')] }, { ...b, log: [...b.log, s('2026-12-03', 'R')] }, b)
  expect(nomes(j)).toEqual(['01A', '03R', '05L'])
  // Juntar de novo não repete nada, nem quando a resposta do servidor se perdeu.
  expect(nomes(junta(j, j, b))).toEqual(nomes(j))
})

test('apagar e corrigir em um aparelho vale no outro, e treino igual repetido no dia continua repetido', () => {
  const b = e({ log: [s('2026-12-01'), s('2026-12-02'), s('2026-12-03'), s('2026-12-03')] })
  const j = junta({ ...b, log: [b.log[0], ...b.log.slice(2)] }, { ...b, log: [s('2026-12-01', 'A', 50), ...b.log.slice(1)] }, b)
  expect(j.log.map((x) => [x.d.slice(-2), x.ex[0].s[0][1]])).toEqual([['01', 50], ['03', 0], ['03', 0]])
})

test('aparelho novo: vem tudo da conta, e as dores daqui ficam', () => {
  const conta = e({ log: [s('2026-12-01')], plano: [dia('Da conta')], prox: 3, cargas: { 'push-up': { kg: 20, falhas: 1 } }, recorde: 9, presilhas: 2 })
  const j = junta(e({ perfil: { ...PERFIL, dores: ['ombro'], hora: '07:00' }, pesos: [] }), conta, null)
  expect(j).toMatchObject({ plano: [{ nome: 'Da conta' }], prox: 3, recorde: 9, presilhas: 2, meus: [], cargas: { 'push-up': { kg: 20 } }, perfil: { dores: ['ombro'], hora: '18:00' } })
  expect(j.perfil!.conferir).toBeUndefined()
  // Sem ter respondido nada, o app precisa perguntar sobre dores e saúde.
  const zero = junta(e({ perfil: null, plano: [], pesos: [] }), conta, null)
  expect(zero.perfil).toMatchObject({ conferir: true, dores: [], restrito: false })
})

test('primeiro encontro de dois aparelhos com história: nada some', () => {
  const l = e({ log: [s('2026-12-02', 'L')], plano: [dia('Daqui')], meus: [dia('Meu')], cargas: { 'push-up': { kg: 10, falhas: 0 }, dip: { kg: 5, falhas: 0 } } })
  const j = junta(l, e({ log: [s('2026-12-01', 'R')], plano: [dia('Da conta')], meus: [dia('Outro')] , cargas: { 'push-up': { kg: 30, falhas: 0 } } }), null)
  expect(nomes(j)).toEqual(['01R', '02L'])
  expect(j.plano[0].nome).toBe('Da conta')
  expect(j.meus.map((d) => d.nome)).toEqual(['Meu', 'Outro', 'Daqui'])
  // Fez flexão por último aqui: vale a carga daqui.
  expect(j.cargas).toEqual({ 'push-up': { kg: 10, falhas: 0 }, dip: { kg: 5, falhas: 0 } })
  expect(j.pesos).toHaveLength(1)
})

test('quem precisa de liberação médica não recebe um plano de força no primeiro encontro', () => {
  const j = junta(e({ perfil: { ...PERFIL, restrito: true }, plano: [dia('Mobilidade')] }), e({ plano: [dia('Força')], log: [s('2026-12-01')] }), null)
  expect(j.plano[0].nome).toBe('Mobilidade')
  expect(j.perfil!.restrito).toBe(true)
})

test('cada escolha segue quem mudou, e o plano troca inteiro', () => {
  const b = e({ meus: [dia('X')] })
  const l = { ...b, esforco: true, meus: [] }
  const r = { ...b, vista: 'lista' as const, plano: [dia('Novo')], prox: 1, trazido: true }
  expect(junta(l, r, b)).toMatchObject({ esforco: true, vista: 'lista', plano: [{ nome: 'Novo' }], prox: 1, trazido: true, meus: [], tema: 'escuro' })
  // Os dois mexeram no plano: vale o aparelho em uso, sem misturar.
  expect(junta({ ...b, plano: [dia('L')], prox: 2 }, r, b)).toMatchObject({ plano: [{ nome: 'L' }], prox: 2, trazido: false })
})

test('presilha gasta em dia que foi treinado no outro aparelho volta', () => {
  const b = e({ log: [s('2026-12-01'), s('2026-12-02')], presilhas: 1 })
  const treinou = { ...b, log: [...b.log, s('2026-12-03'), s('2026-12-04')] }
  const parado = { ...b, seguros: ['2026-12-03'], presilhas: 0 }
  for (const j of [junta(parado, treinou, b), junta(treinou, parado, b)]) expect(j).toMatchObject({ seguros: [], presilhas: 1, recorde: 4 })
  const outro = { ...b, seguros: ['2026-12-03'], presilhas: 0 }
  expect(junta(outro, b, b)).toMatchObject({ seguros: ['2026-12-03'], presilhas: 0 })
})

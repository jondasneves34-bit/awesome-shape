import { expect, test, vi } from 'vitest'
import type { Estado } from '../src/estado'
import { planejar, TODOS_AVISOS } from '../src/lib/avisos'
import { gerar, type Perfil } from '../src/lib/plano'
import { somar } from '../src/lib/sequencia'

vi.stubGlobal('localStorage', { getItem: () => null })
const { EMBLEMAS } = await import('../src/estado')
const PERFIL: Perfil = { modo: 'musculacao', objetivo: 'musculo', nivel: 2, flexoes: 12, barras: 3, dias: [1, 3, 5], minutos: 45, equip: ['barra', 'halter', 'maquina'], dores: [], sexo: 'male', hora: '18:00', restrito: false }
// Quarta-feira, dia de treino, às 9 h.
const HOJE = '2026-12-30', AGORA = new Date(`${HOJE}T09:00`)
const dias = (...n: number[]) => n.map((k) => ({ d: somar(HOJE, -k), tipo: 'treino' as const, nome: 'A', cor: 'azul' as const, min: 30, ex: [] }))
const e = (x: Partial<Estado> = {}) => ({ perfil: PERFIL, plano: gerar(PERFIL), prox: 1, log: [], seguros: [], presilhas: 0, agenda: {}, inicio: '', avisos: TODOS_AVISOS, ...x }) as unknown as Estado
const de = (x: Partial<Estado>, tipo?: string) => planejar(e(x), AGORA).filter((a) => !tipo || a.tipo === tipo)
const local = (iso: string) => { const d = new Date(iso); return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}` }

test('hora do treino: nos dias do plano, com o treino da vez, e some depois de treinar', () => {
  const semSaudade = { ...TODOS_AVISOS, volta: false }
  const t = de({ log: dias(2), avisos: semSaudade }, 'treino')
  // No dia da mensagem de saudade, só ela.
  expect(de({ log: dias(2) }, 'treino').map((a) => a.dia)).not.toContain('2027-01-04')
  expect(t.map((a) => local(a.quando))).toEqual(['12/30 18:00', '1/1 18:00', '1/4 18:00', '1/6 18:00'])
  const nome = gerar(PERFIL)[1].nome
  for (const a of t) expect(a.titulo).toContain(nome)
  expect(new Set(t.map((a) => a.titulo)).size).toBeGreaterThan(1)
  expect(de({ log: dias(0) }, 'treino').map((a) => a.dia)).not.toContain(HOJE)
  // Já passou da hora de hoje: não promete para trás.
  expect(planejar(e(), new Date(`${HOJE}T19:00`)).every((a) => new Date(a.quando) > new Date(`${HOJE}T19:00`))).toBe(true)
})

test('sequência em risco: só na última noite que ainda salva, contando as presilhas', () => {
  expect(de({ log: dias(1) }, 'sequencia')).toEqual([])
  const r = de({ log: dias(1, 2, 3) }, 'sequencia')
  expect(r.map((a) => [local(a.quando), a.dia])).toEqual([['12/30 20:30', HOJE]])
  expect(r[0].titulo).toContain('3 dias')
  expect(de({ log: dias(1, 2, 3), presilhas: 2 }, 'sequencia')[0].dia).toBe('2027-01-01')
  expect(de({ log: dias(0, 1) }, 'sequencia')[0].dia).toBe('2026-12-31')
  expect(local(de({ log: dias(1, 2), perfil: { ...PERFIL, hora: '21:30' } }, 'sequencia')[0].quando)).toBe('12/30 22:00')
})

test('marcos: fechar a barra e ganhar emblema vencem a frase comum, e os nomes são os do app', () => {
  const ate = (n: number) => dias(...Array.from({ length: n }, (_, k) => k + 1))
  expect(de({ log: ate(6) }, 'treino')[0].titulo).toBe('Hoje fecha a barra')
  for (const m of EMBLEMAS) expect(de({ log: ate(m.dias - 1) }, 'treino')[0].titulo).toBe(`Hoje sai o emblema ${m.nome}`)
})

test('saudade: quatro mensagens em um mês e silêncio, sem disputar com a hora do treino', () => {
  const v = de({ log: dias(1) }, 'volta')
  expect(v.map((a) => a.dia)).toEqual([2, 6, 14, 29].map((n) => somar(HOJE, n)))
  expect(de({ log: dias(90) }, 'volta')).toEqual([])
  expect(de({}, 'volta')).toHaveLength(3)
  const t = de({ log: dias(1) })
  expect(new Set(t.filter((a) => a.tipo !== 'sequencia' && a.tipo !== 'semana').map((a) => a.dia)).size).toBe(t.filter((a) => a.tipo !== 'sequencia' && a.tipo !== 'semana').length)
  // Com presilhas, a sequência ainda está de pé: não é hora de dizer que a pessoa sumiu.
  expect(de({ log: dias(1, 2), presilhas: 2 }, 'volta')[0].dia).toBe(somar(HOJE, 6))
})

test('resumo da semana, escolhas desligadas e quem só faz mobilidade', () => {
  const s = de({ log: dias(0, 2) }, 'semana')
  expect(s.map((a) => [local(a.quando), a.titulo, a.dia])).toEqual([['1/3 19:00', 'Semana fechada: 2 treinos', null]])
  expect(de({ log: dias(9) }, 'semana')).toEqual([])
  expect(planejar(e({ log: dias(0, 1), avisos: { treino: false, sequencia: false, volta: false, semana: false, amigos: true } }), AGORA)).toEqual([])
  expect(planejar(e({ perfil: null }), AGORA)).toEqual([])
  const leve = { ...PERFIL, restrito: true }
  for (const a of de({ perfil: leve, plano: gerar(leve) }, 'treino')) expect(a.titulo).not.toMatch(/undefined|peso/)
})

test('cabe nos limites do servidor', () => {
  const longo = gerar(PERFIL).map((d) => ({ ...d, nome: 'x'.repeat(200) }))
  for (const x of [{}, { log: dias(1, 2, 3) }, { plano: longo }]) {
    const l = de(x)
    expect(l.length).toBeLessThanOrEqual(40)
    for (const a of l) { expect(a.titulo.length).toBeLessThanOrEqual(80); expect(a.texto.length).toBeLessThanOrEqual(200); expect(a.rota).toMatch(/^\/[a-z]*$/); expect(a.titulo + a.texto).not.toMatch(/—|undefined/) }
  }
})

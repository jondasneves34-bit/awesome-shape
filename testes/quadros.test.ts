import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import type { Estado, Sessao } from '../src/estado'
import { previstos, regioes, semana, sugerir } from '../src/lib/agenda'
import { TODOS_AVISOS } from '../src/lib/avisos'
import { ex, MUSCULOS } from '../src/lib/base'
import { andamento, criarMes, maiorCorrida } from '../src/lib/desafios'
import { fadiga, forca, tempos, umaRep } from '../src/lib/numeros'
import { andado, anotar, chegada, chegou, ritmo } from '../src/lib/peso'
import { disponivel, gerar, volume, type Perfil } from '../src/lib/plano'
import { diaSemana, somar } from '../src/lib/sequencia'
import { FERRO } from '../src/lib/treino'
import { NOMES } from '../src/ui/Boneco'

const H = '2026-12-28' // segunda
const perfil: Perfil = { objetivo: 'musculo', modo: 'musculacao', nivel: 2, flexoes: 12, barras: 3, dias: [1, 3, 5], minutos: 60, equip: ['halter', 'barra', 'banco', 'rack', 'polia', 'maquina', 'barrafixa'], dores: [], restrito: false, sexo: 'male', hora: '18:00' }
const estado = (x: Partial<Estado> = {}, p: Partial<Perfil> = {}): Estado => ({ v: 1, perfil: { ...perfil, ...p }, plano: gerar({ ...perfil, ...p }), prox: 0, meus: [], cargas: {}, log: [], seguros: [], presilhas: 0, recorde: 0, voltas: 0, aulas: [], ativa: null, agenda: {}, pesos: [], meta: null, desafios: null, quadros: [], tema: 'auto', ferro: FERRO, esforco: false, leve: null, proprios: [], comparar: false, trazido: false, guardados: {}, inicio: '', eu: { nome: '', visual: null, foto: '' }, vista: '', avisos: TODOS_AVISOS, ...x })
const sessao = (d: string, x: Partial<Sessao> = {}): Sessao => ({ d, tipo: 'treino', nome: 'Treino', cor: 'vermelha', min: 40, ex: [{ id: 'barbell-bench-press', s: [[8, 60], [8, 60]], t: 300 }], ...x })

describe('semana do plano', () => {
  it('vai de segunda a domingo, também quando hoje é domingo', () => {
    expect(semana(H)[0]).toBe(H)
    expect(semana('2027-01-03')).toEqual(semana(H))
    expect(semana(H, 1)[0]).toBe('2027-01-04')
  })
  it('segue a fila do plano; o que foi marcado à mão não gasta a vez', () => {
    const e = estado()
    const nomes = (x: Estado) => [...previstos(x, H, 5).values()].map((o) => (o.tipo === 'descanso' ? '-' : o.dia.nome))
    expect(nomes(e)).toEqual([e.plano[0].nome, '-', e.plano[1].nome, '-', e.plano[2].nome])
    const m = { nome: 'Meu', cor: 'verde' as const, itens: [] }
    expect(nomes({ ...e, agenda: { [H]: m } })).toEqual(['Meu', '-', e.plano[0].nome, '-', e.plano[1].nome])
    expect(nomes({ ...e, prox: 1, log: [sessao(H)] })).toEqual(['-', '-', e.plano[1].nome, '-', e.plano[2].nome])
  })
  it('mostra primeiro o músculo alvo', () => {
    expect(regioes({ nome: '', cor: 'azul', itens: [{ ex: 'lat-pulldown', s: 3, lo: 8, hi: 12, r: 90, rir: 2 }] })[0]).toBe(MUSCULOS[ex('lat-pulldown').m[0][0]])
  })
})

describe('sugestões para um dia livre', () => {
  it('sempre há ideia, só com o equipamento da pessoa e longe do que cansa na véspera e no dia seguinte', () => {
    for (const p of [{}, { modo: 'calistenia', equip: ['barrafixa'] }, { equip: [], nivel: 1 }, { dores: ['joelho', 'ombro', 'lombar', 'punho'] }, { dias: [1, 2, 3, 4, 5, 6] }] as Partial<Perfil>[]) {
      const e = estado({}, p)
      const fila = previstos(e, H, 21)
      for (let k = 0; k < 7; k++) {
        const d = somar(H, k)
        const ideias = sugerir(e, d, H)
        expect(ideias.length).toBeGreaterThan(0)
        for (const { dia } of ideias) for (const i of dia.itens) if (dia.cor !== 'branca') expect(disponivel(ex(i.ex), e.perfil!), i.ex).toBe(true)
        const reforco = ideias.find((i) => i.dia.nome.startsWith('Reforço'))
        for (const viz of [somar(d, -1), somar(d, 1)]) {
          const x = fila.get(viz)
          if (!reforco || !x || x.tipo === 'descanso') continue
          const v = volume(x.dia.itens)
          for (const i of reforco.dia.itens) expect(v[ex(i.ex).m[0][0]] ?? 0, `${i.ex} em ${d}`).toBeLessThan(2)
        }
      }
    }
  })
  it('com restrição de saúde, só mobilidade', () => {
    expect(sugerir(estado({ plano: [] }, { restrito: true }), H, H).map((s) => s.dia.cor)).toEqual(['branca'])
  })
})

describe('desafios do mês', () => {
  it('cabem no que resta do mês e no que o plano pede', () => {
    for (let k = 0; k < 31; k++) {
      const d = somar('2026-12-01', k)
      const m = criarMes(estado(), d)
      const resta = 31 - k
      for (const x of m.lista) expect(x.meta, x.id).toBeGreaterThan(0)
      const dias = Array.from({ length: resta }, (_, i) => somar(d, i)).filter((y) => perfil.dias.includes(diaSemana(y))).length
      expect(m.lista.find((x) => x.id === 'treinos')?.meta ?? 0).toBeLessThanOrEqual(dias)
      expect(m.lista.find((x) => x.id === 'seguidos')!.meta).toBeLessThanOrEqual(resta)
    }
  })
  it('sobem com o que a pessoa já fez', () => {
    const log = Array.from({ length: 10 }, (_, i) => sessao(somar('2026-11-05', i)))
    const novo = criarMes(estado(), '2026-12-01').lista
    const velho = criarMes(estado({ log }), '2026-12-01').lista
    expect(velho.find((d) => d.id === 'seguidos')!.meta).toBeGreaterThan(novo.find((d) => d.id === 'seguidos')!.meta)
    expect(velho.find((d) => d.id === 'kg')!.meta).toBeGreaterThan(9000)
  })
  it('contam só o mês deles', () => {
    const e = estado({ log: [sessao('2026-11-30'), sessao('2026-12-01'), sessao('2026-12-02')], aulas: ['a', 'b'], desafios: { mes: '2026-12', aulas: 1, lista: [] } })
    expect(andamento(e, { id: 'seguidos', meta: 9 })).toBe(2)
    expect(andamento(e, { id: 'treinos', meta: 1 })).toBe(1)
    expect(andamento(e, { id: 'kg', meta: 9999 })).toBe(1920)
    expect(andamento(e, { id: 'tecnica', meta: 9 })).toBe(1)
  })
  it('presilha não soma nem quebra a corrida', () => {
    expect(maiorCorrida(['2026-12-01', '2026-12-03'], ['2026-12-02'])).toBe(2)
    expect(maiorCorrida(['2026-12-01', '2026-12-03'], [])).toBe(1)
  })
})

describe('peso', () => {
  it('ritmo, chegada e caminho nos dois sentidos', () => {
    expect(ritmo(80, 70)).toBe(0.4)
    expect(ritmo(60, 66)).toBe(0.15)
    expect(chegada({ d: H, kg: 80 }, 76)).toBe(somar(H, 70))
    expect(chegou({ kg: 76, de: 80, d: H }, 76.1)).toBe(false)
    expect(chegou({ kg: 76, de: 80, d: H }, 75.9)).toBe(true)
    expect(chegou({ kg: 66, de: 60, d: H }, 66)).toBe(true)
    expect(andado({ kg: 76, de: 80, d: H }, 79)).toBe(0.25)
    expect(andado({ kg: 76, de: 80, d: H }, 82)).toBe(0)
  })
  it('um registro por dia, em ordem', () => {
    expect(anotar([{ d: H, kg: 80 }], { d: H, kg: 79 })).toEqual([{ d: H, kg: 79 }])
    expect(anotar([{ d: H, kg: 80 }], { d: somar(H, -1), kg: 81 }).map((p) => p.kg)).toEqual([81, 80])
  })
})

describe('números', () => {
  it('fadiga cai com o descanso e nunca passa de 100', () => {
    const muito = Array.from({ length: 6 }, (_, i) => ({ id: 'barbell-bench-press', s: Array.from({ length: 5 }, () => [8, 60] as [number, number]), t: i }))
    expect(fadiga(estado({ log: [sessao(H, { ex: muito })] }), H).Chest).toBe(100)
    const [a, b] = [0, -3].map((n) => fadiga(estado({ log: [sessao(somar(H, n))] }), H).Chest)
    expect(a).toBeGreaterThan(b)
    expect(b).toBeGreaterThan(0)
  })
  it('força estimada e médias de tempo', () => {
    expect(umaRep(1, 100)).toBe(100)
    expect(umaRep(20, 50)).toBe(0)
    expect(forca(estado({ log: [sessao(H)] }), H).Chest).toBe(76)
    const t = tempos(estado({ log: [sessao(H), sessao(somar(H, -1), { min: 20 })] }), H)!
    expect(t).toMatchObject({ sessao: 30, sessoes: 2, serie: 150, porEx: [{ id: 'barbell-bench-press', seg: 300, serie: 150, vezes: 2 }] })
    expect(tempos(estado(), H)).toBeNull()
  })
})

it('o mapa do corpo tem os 22 músculos nos dois sexos', () => {
  for (const s of ['male', 'female']) expect([...new Set(readFileSync(`public/data/musculos/${s}.bin`))].filter(Boolean).sort((a, b) => a - b)).toEqual(NOMES.map((_, i) => i + 1))
})

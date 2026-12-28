import { describe, expect, it } from 'vitest'
import { comCarga, erro, ex, EXERCICIOS, familia, incomoda, MUSCULOS, porTempo, type Dor } from '../src/lib/base'
import { AQUECE, equivalentes, ESCADAS, gerar, minutosDe, mobilidade, OPCOES, rapida, volume, type Modo, type Objetivo, type Perfil } from '../src/lib/plano'
import { avaliar } from '../src/lib/progresso'
import { acertar, barraAtual, barrasFechadas, corrente, marcar, somar } from '../src/lib/sequencia'

const TUDO = ['halter', 'barra', 'banco', 'rack', 'polia', 'maquina', 'kettlebell', 'elastico', 'barrafixa', 'paralelas', 'fita', 'caixote', 'bola', 'rolo']
const perfil = (p: Partial<Perfil> = {}): Perfil => ({ objetivo: 'musculo', modo: 'musculacao', nivel: 2, flexoes: 12, barras: 3, dias: [1, 2, 4, 5], minutos: 60, equip: TUDO, dores: [], restrito: false, sexo: 'male', hora: '18:00', ...p })

describe('base de exercícios', () => {
  it('todo exercício tem nome, músculo traduzido, erro explicado e família', () => {
    expect(EXERCICIOS.length).toBeGreaterThan(680)
    for (const e of EXERCICIOS) {
      expect(e.n, e.id).toBeTruthy()
      expect(e.nv, e.id).toBeGreaterThan(0)
      for (const [m] of e.m) expect(MUSCULOS[m], `${e.id} ${m}`).toBeTruthy()
      for (const [, r] of e.e) expect(erro(r), `${e.id} ${r}`).toBeTruthy()
      expect(familia(e).opcoes).toHaveLength(3)
    }
  })
  it('classifica nomes traiçoeiros', () => {
    const f = Object.fromEntries(['crunches', 'cable-wood-chopper', 'eccentric-nordic-assisted', 'single-arm-overhead-cable-extension', 'scapular-pull-up', 'treadmill-run', 'jump-rope', 'nordic-hamstring-curl', 'side-plank-lateral-raise'].map((i) => [i, ex(i).familia]))
    expect(f).toEqual({ crunches: 'coreflexao', 'cable-wood-chopper': 'corerotacao', 'eccentric-nordic-assisted': 'flexora', 'single-arm-overhead-cable-extension': 'triceps', 'scapular-pull-up': 'sustentacao', 'treadmill-run': 'cardio', 'jump-rope': 'cardio', 'nordic-hamstring-curl': 'flexora', 'side-plank-lateral-raise': 'corelateral' })
  })
  it('só mobilidade cai na família genérica', () => {
    for (const e of EXERCICIOS.filter((x) => x.familia === 'mobilidade')) expect(e.p, e.id).toMatch(/Mobility|Stretch|Rotation|Squat|Isolation|Core|Hinge|Pull|Push/)
    expect(EXERCICIOS.filter((x) => x.familia === 'mobilidade').length).toBeLessThan(50)
  })
  it('listas do gerador só usam exercícios que existem', () => {
    for (const id of [...Object.values(OPCOES).flat(), ...Object.values(ESCADAS).flatMap((e) => e.degraus.map((d) => d.ex)), ...Object.values(AQUECE).flat(), ...[0, 1, 2].flatMap((n) => mobilidade(n).itens.map((i) => i.ex))]) expect(() => ex(id)).not.toThrow()
  })
})

describe('gerador', () => {
  const objetivos: Objetivo[] = ['musculo', 'forca', 'condicionar', 'saude']
  const modos: Modo[] = ['musculacao', 'calistenia', 'mista']
  const kits = [TUDO, [], ['halter'], ['barrafixa', 'paralelas'], ['elastico'], ['halter', 'banco', 'barrafixa']]
  const dores: Dor[][] = [[], ['ombro'], ['lombar'], ['joelho'], ['punho'], ['ombro', 'lombar', 'joelho', 'punho']]
  it('respeita equipamento, dor, nível e tempo em todas as combinações', () => {
    let n = 0
    for (const objetivo of objetivos) for (const modo of modos) for (const equip of kits) for (const dor of dores) for (const nivel of [1, 2, 3] as const) for (const minutos of [15, 45, 75]) for (let d = 2; d <= 6; d++) {
      const p = perfil({ objetivo, modo, equip, dores: dor, nivel, minutos, dias: Array.from({ length: d }, (_, i) => i), flexoes: [0, 12, 30][nivel - 1], barras: [0, 3, 10][nivel - 1] })
      const plano = gerar(p)
      expect(plano).toHaveLength(d)
      for (const dia of plano) {
        const onde = JSON.stringify({ objetivo, modo, equip, dor, nivel, minutos, d, dia: dia.nome })
        expect(dia.itens.length, onde).toBeGreaterThan(0)
        expect(new Set(dia.itens.map((i) => i.ex)).size, onde).toBe(dia.itens.length)
        if (dia.itens.length > 3) expect(minutosDe(dia.itens), onde).toBeLessThanOrEqual(minutos * 1.1 + 3)
        for (const i of dia.itens) {
          const e = ex(i.ex)
          expect(incomoda(e, dor), `${onde} ${i.ex}`).toBe(false)
          if (!i.esc) expect(e.eq.every((q) => equip.includes(q)) && e.nv <= nivel, `${onde} ${i.ex}`).toBe(true)
          else expect(ESCADAS[i.esc].degraus.find((g) => g.ex === i.ex)!.eq ?? equip[0], `${onde} ${i.ex}`).toSatisfy((q: string | undefined) => !q || equip.includes(q))
          if (modo === 'calistenia') expect(comCarga(e), `${onde} ${i.ex}`).toBe(false)
          n++
        }
      }
    }
    expect(n).toBeGreaterThan(10000)
  })
  it('academia, 4 dias, 60 min: cada grande grupo perto de 10 séries e duas vezes na semana', () => {
    const plano = gerar(perfil())
    const v = volume(plano.flatMap((d) => d.itens))
    for (const m of ['Quads', 'Glutes', 'Hamstrings', 'Chest', 'Lats', 'Upper Back']) {
      expect(v[m], m).toBeGreaterThanOrEqual(7)
      expect(plano.filter((d) => volume(d.itens)[m]).length, m).toBeGreaterThanOrEqual(2)
    }
    for (const m in v) expect(v[m], m).toBeLessThanOrEqual(22)
  })
  it('triagem positiva não recebe treino de força', () => expect(gerar(perfil({ restrito: true }))).toEqual([]))
  it('calistenia começa no degrau do teste', () => {
    const primeiro = (p: Partial<Perfil>, esc: string) => gerar(perfil({ modo: 'calistenia', equip: ['barrafixa'], ...p })).flatMap((d) => d.itens).find((i) => i.esc === esc)!.ex
    expect(primeiro({ flexoes: 0 }, 'flexao')).toBe('wall-push')
    expect(primeiro({ flexoes: 12 }, 'flexao')).toBe('push-up')
    expect(primeiro({ barras: 0 }, 'barra')).toBe('dead-hang')
    expect(primeiro({ barras: 1 }, 'barra')).toBe('slow-pull')
    expect(primeiro({ barras: 7 }, 'barra')).toBe('pull-ups')
  })
  it('quem não faz flexão não recebe pike, e quem não tem barra ainda puxa', () => {
    const ids = gerar(perfil({ modo: 'calistenia', nivel: 1, flexoes: 0, barras: 0, equip: [], dias: [1, 3, 5], minutos: 45 })).map((d) => d.itens.map((i) => i.ex))
    expect(ids.flat()).not.toContain('pike-push-up')
    for (const dia of ids) expect(dia).toContain('towel-doorframe-row')
  })
  it('exercício sem carga tem faixa de 8 a 15', () => {
    const i = gerar(perfil({ equip: ['halter'], modo: 'calistenia' })).flatMap((d) => d.itens).find((x) => /lunge/.test(x.ex))!
    expect([i.lo, i.hi]).toEqual([8, 15])
  })
  it('versão rápida cabe em cerca de 10 minutos', () => { for (const d of gerar(perfil())) expect(minutosDe(rapida(d).itens)).toBeLessThanOrEqual(12) })
  it('equivalentes trabalham o mesmo músculo principal', () => {
    const p = perfil()
    for (const id of ['barbell-bench-press', 'push-up', 'lat-pulldown', 'barbell-squat']) {
      const lista = equivalentes(id, p)
      expect(lista.length, id).toBeGreaterThan(2)
      for (const e of lista) expect(e.m[0][0]).toBe(ex(id).m[0][0])
    }
  })
})

describe('progressão', () => {
  const p = perfil()
  const supino = { ex: 'barbell-bench-press', s: 3, lo: 6, hi: 10, r: 90, rir: 2 }
  it('sobe a carga só com todas as séries no topo', () => {
    expect(avaliar(supino, [[10, 40], [10, 40], [10, 40]], undefined, p)).toMatchObject({ acao: 'sobe', carga: { kg: 42.5, falhas: 0 } })
    expect(avaliar(supino, [[10, 40], [10, 40], [9, 40]], undefined, p).acao).toBe('mantem')
    expect(avaliar(supino, [[10, 40], [10, 40]], undefined, p).acao).toBe('mantem')
  })
  it('reduz 10% só na segunda falha seguida', () => {
    const um = avaliar(supino, [[6, 60], [5, 60], [4, 60]], undefined, p)
    expect(um).toMatchObject({ acao: 'mantem', carga: { falhas: 1 } })
    expect(avaliar(supino, [[6, 60], [5, 60], [4, 60]], um.carga, p)).toMatchObject({ acao: 'desce', carga: { kg: 54, falhas: 0 } })
  })
  it('calistenia avança, pula degrau sem equipamento e recua', () => {
    const q = perfil({ equip: ['barrafixa'] })
    const flexao = { ex: 'push-up', s: 3, lo: 6, hi: 15, r: 90, rir: 2, esc: 'flexao' }
    expect(avaliar(flexao, [[15, 0], [15, 0], [15, 0]], undefined, q)).toMatchObject({ acao: 'avanca', item: { ex: 'diamond-push-ups', lo: 5, hi: 12 } })
    expect(avaliar(flexao, [[4, 0], [3, 0], [3, 0]], { kg: 0, falhas: 1 }, q)).toMatchObject({ acao: 'recua', item: { ex: 'bodyweight-knee-push-ups' } })
    const pontas = { ex: 'toes-to-bar', s: 3, lo: 4, hi: 10, r: 90, rir: 2, esc: 'core' }
    expect(avaliar(pontas, [[10, 0], [10, 0], [10, 0]], undefined, q)).toMatchObject({ acao: 'sobe', item: { ex: 'toes-to-bar', hi: 12 } })
  })
  it('não inventa progresso sem séries', () => expect(avaliar(supino, [], { kg: 50, falhas: 1 }, p)).toMatchObject({ acao: 'mantem', carga: { kg: 50, falhas: 1 } }))
  it('tempo é medido em segundos', () => expect(porTempo(ex('front-plank-on-elbows')) && !porTempo(ex('push-up')) && !porTempo(ex('side-plank-lateral-raise'))).toBe(true))
})

describe('sequência', () => {
  const H = '2026-12-28'
  const atras = (...n: number[]) => n.map((x) => somar(H, -x)).sort()
  it('conta até ontem enquanto hoje não foi feito', () => expect(corrente({ feitos: atras(1, 2, 3), seguros: [] }, H)).toHaveLength(3))
  it('atravessa mês, ano e horário de verão', () => { expect(somar('2026-12-31', 1)).toBe('2027-01-01'); expect(somar('2028-02-28', 1)).toBe('2028-02-29') })
  it('presilha segura um dia, sem somar', () => {
    const r = acertar({ feitos: atras(2, 3), seguros: [], presilhas: 1 }, H)
    expect(r).toMatchObject({ usadas: 1, quebrou: false, dias: { presilhas: 0 } })
    expect(corrente(r.dias, H)).toHaveLength(2)
    expect(acertar(r.dias, H).usadas).toBe(0)
  })
  it('não gasta presilha à toa quando já não dá para salvar', () => expect(acertar({ feitos: atras(5), seguros: [], presilhas: 2 }, H)).toMatchObject({ quebrou: true, usadas: 0, dias: { presilhas: 2 } }))
  it('sete dias fecham a barra e dão presilha, até o limite', () => {
    const r = marcar({ feitos: atras(1, 2, 3, 4, 5, 6), seguros: [], presilhas: 0 }, H)
    expect(r.premio).toMatchObject({ sequencia: 7, fechouBarra: true, presilhas: 1 })
    expect(barraAtual(corrente(r.dias, H), H)).toHaveLength(7)
    expect(barraAtual(corrente(r.dias, H), somar(H, 1))).toHaveLength(0)
    expect(marcar(r.dias, H).premio).toMatchObject({ fechouBarra: false, primeiraDoDia: false, presilhas: 1 })
  })
  it('barras fechadas não somem quando a sequência quebra', () => {
    const semana = [1, 2, 3, 4, 5, 6, 7].map((n) => somar('2026-10-01', n))
    expect(barrasFechadas([...semana, ...atras(1, 2)], [])).toBe(1)
    expect(barrasFechadas(semana.filter((_, i) => i !== 3), [semana[3]])).toBe(0)
  })
  it('voltar depois de quebrar dá bônus; o primeiro dia da vida não', () => {
    expect(marcar({ feitos: atras(9), seguros: [], presilhas: 0 }, H).premio).toMatchObject({ voltou: true, presilhas: 1 })
    expect(marcar({ feitos: [], seguros: [], presilhas: 0 }, H).premio).toMatchObject({ voltou: false, presilhas: 0 })
  })
})

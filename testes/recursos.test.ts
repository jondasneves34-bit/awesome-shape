import { afterEach, describe, expect, it } from 'vitest'
import type { Sessao } from '../src/estado'
import { semanaLeve } from '../src/lib/agenda'
import { comCarga, ex, existe, porTempo, registrar } from '../src/lib/base'
import { converter, desempacotar, empacotar, lerCsv, lerTreinos, parecido, planilha, quando } from '../src/lib/planilha'
import { disponivel, equivalentes, modelo, PRONTOS, type Item, type Perfil } from '../src/lib/plano'
import { aliviar, cargaLeve, curva, depois, FERRO, marcas, montarBarra, quebra, rampa, recordesDe } from '../src/lib/treino'

const perfil: Perfil = { objetivo: 'musculo', modo: 'musculacao', nivel: 2, flexoes: 12, barras: 3, dias: [1, 3, 5], minutos: 60, equip: ['halter', 'barra', 'banco', 'rack', 'polia', 'maquina', 'barrafixa'], dores: [], restrito: false, sexo: 'male', hora: '18:00' }
const item = (x: Partial<Item> = {}): Item => ({ ex: 'barbell-bench-press', s: 2, lo: 8, hi: 12, r: 90, rir: 2, ...x })
const sessao = (d: string, s: Sessao['ex'][number]['s'], id = 'barbell-bench-press'): Sessao => ({ d, tipo: 'treino', nome: 'Treino', cor: 'vermelha', min: 40, ex: [{ id, s }] })

describe('barra e aquecimento', () => {
  it('monta com as anilhas que existem e avisa quando não dá o peso exato', () => {
    expect(montarBarra(60, FERRO)).toEqual({ lado: [20], total: 60 })
    expect(montarBarra(102.5, FERRO)).toEqual({ lado: [20, 20, 1.25], total: 102.5 })
    expect(montarBarra(61, FERRO).total).toBe(60)
    expect(montarBarra(15, FERRO)).toEqual({ lado: [], total: 20 })
    // Pegar a maior primeiro erraria: 15 deixa 5 sem par, e 10 + 10 fecha.
    expect(montarBarra(60, { barra: 20, pares: { 15: 1, 10: 2 } })).toEqual({ lado: [10, 10], total: 60 })
    expect(montarBarra(60, { ...FERRO, barra: 10 }).lado).toEqual([20, 5])
    expect(montarBarra(500, { barra: 20, pares: { 10: 1 } }).total).toBe(40)
  })
  it('aquece subindo, sempre abaixo do peso do treino', () => {
    expect(rampa(100, 20)).toEqual([[10, 20], [6, 60], [3, 80]])
    for (const kg of [0, 5, 20, 22.5, 40, 200]) for (const base of [0, 20]) {
      const l = rampa(kg, base).map(([, k]) => k)
      expect(l.every((k, i) => k < kg && k > (l[i - 1] ?? 0) && k >= base), `${kg} ${base}`).toBe(true)
    }
  })
})

describe('ordem das séries', () => {
  const s = (n: number) => Array.from({ length: n }, () => [10, 0] as [number, number])
  it('sem dupla, repete o exercício e depois avança', () => {
    const l = [item(), item()]
    expect(depois(l, [s(1), []], 0)).toEqual({ i: 0, descansa: true })
    expect(depois(l, [s(2), []], 0)).toEqual({ i: 1, descansa: true })
    expect(depois(l, [s(2), s(2)], 1)).toBeNull()
  })
  it('em dupla, alterna e só descansa no fim da volta', () => {
    const l = [item({ sup: true }), item(), item()]
    expect(depois(l, [s(1), [], []], 0)).toEqual({ i: 1, descansa: false })
    expect(depois(l, [s(1), s(1), []], 1)).toEqual({ i: 0, descansa: true })
    expect(depois(l, [s(2), s(2), []], 1)).toEqual({ i: 2, descansa: true })
    expect(depois(l, [s(0), s(1), []], 1, [0])).toEqual({ i: 1, descansa: true })
  })
  it('dupla marcada no último exercício não quebra', () => expect(depois([item({ sup: true })], [s(2)], 0)).toBeNull())
})

describe('recordes', () => {
  const log = [sessao('2026-12-01', [[8, 60], [8, 60]]), sessao('2026-12-05', [[5, 70]])]
  it('compara com o histórico e com as séries de hoje; a primeira vez não conta', () => {
    expect(marcas(log, 'barbell-bench-press')).toMatchObject({ n: 3, kg: 70 })
    expect(quebra(log, 'barbell-bench-press', [], [3, 72.5])).toBe('carga')
    expect(quebra(log, 'barbell-bench-press', [], [10, 65])).toBe('forca')
    expect(quebra(log, 'barbell-bench-press', [[10, 65]], [10, 65])).toBeNull()
    expect(quebra(log, 'push-up', [], [30, 0])).toBeNull()
    expect(quebra([sessao('2026-12-01', [[10, 0]], 'push-up')], 'push-up', [], [11, 0])).toBe('reps')
  })
  it('mostra um por exercício e dá preferência à carga', () => {
    expect(recordesDe(log, sessao('2026-12-08', [[3, 75], [12, 65]]))).toEqual([{ id: 'barbell-bench-press', tipo: 'carga', s: [3, 75] }])
  })
  it('a curva tem um ponto por dia, em ordem', () => expect(curva(log, 'barbell-bench-press')).toEqual({ pesa: true, pontos: [{ d: '2026-12-01', v: 76 }, { d: '2026-12-05', v: 81.7 }] }))
})

describe('semana leve e modelos', () => {
  it('cai na quarta semana, de segunda a domingo', () => {
    const e = { leve: { cada: 4, de: '2026-12-02' } }
    expect(['2026-12-02', '2026-12-20', '2026-12-21', '2026-12-27', '2026-12-28', '2027-01-18'].map((d) => semanaLeve(e, d))).toEqual([false, false, true, true, false, true])
    expect(semanaLeve({ leve: null }, '2026-12-21')).toBe(false)
    expect(aliviar({ nome: '', cor: 'verde', itens: [item({ s: 3 }), item({ s: 1 })] }).itens.map((i) => i.s)).toEqual([2, 1])
    expect(cargaLeve(62.5)).toBe(56.5)
  })
  it('todo modelo sai com exercícios que a pessoa pode fazer', () => {
    for (const p of [perfil, { ...perfil, equip: [], modo: 'calistenia' as const }, { ...perfil, nivel: 1 as const, dores: ['lombar' as const] }]) for (const m of PRONTOS) for (const d of modelo(m.dias, p)) {
      expect(d.itens.length, `${m.nome} ${d.nome}`).toBeGreaterThan(1)
      for (const i of d.itens) expect(i.esc || disponivel(ex(i.ex), p), i.ex).toBeTruthy()
    }
    expect(modelo(['5a', '5b'], perfil)[0].itens[0]).toMatchObject({ s: 5, lo: 5, hi: 5 })
  })
})

describe('exercício próprio', () => {
  afterEach(() => registrar([]))
  it('entra nas trocas; oculto some das listas e continua legível', () => {
    registrar([{ id: 'meu-1', n: 'Supino da garagem', m: 'Chest', eq: ['barra'], medida: 'carga' }, { id: 'meu-2', n: 'Ponte', m: 'Chest', eq: [], medida: 'tempo', oculto: true }])
    expect([comCarga(ex('meu-1')), porTempo(ex('meu-1')), porTempo(ex('meu-2'))]).toEqual([true, false, true])
    expect(parecido('supino da garagem')).toBe('meu-1')
    expect(equivalentes('barbell-bench-press', { ...perfil, equip: ['barra'] }).map((e) => e.id)).not.toContain('meu-2')
    registrar([])
    expect(existe('meu-1')).toBe(false)
  })
})

describe('arquivos', () => {
  it('lê CSV com aspas, separador e quebra de linha dentro do campo', () => {
    expect(lerCsv('\uFEFFa;b\r\n"x;1";"diz ""oi""\nfim"\r\n')).toEqual([['a', 'b'], ['x;1', 'diz "oi"\nfim']])
    expect(quando('28 Dec 2025, 17:30')).toEqual({ d: '2025-12-28', min: 1050 })
    expect(quando('3 fev. 2026 07:05')?.d).toBe('2026-02-03')
    expect([quando('2026-02-31'), quando('ontem')]).toEqual([null, null])
  })
  it('entende Strong, Hevy e FitNotes', () => {
    const strong = lerTreinos('Date,Workout Name,Duration,Exercise Name,Set Order,Weight,Reps,Distance,Seconds,Notes,Workout Notes,RPE\n2025-12-28 17:30:00,"Push",1h 5m,"Bench Press (Barbell)",W,20,10,0,0,,,\n2025-12-28 17:30:00,"Push",1h 5m,"Bench Press (Barbell)",1,60,8,0,0,,,8\n')!
    expect(strong).toMatchObject({ semUnidade: true, perdidas: 0, treinos: [{ d: '2025-12-28', nome: 'Push', min: 65, series: [{ reps: 8, peso: 60, rir: 2 }] }] })
    const mapa = { 'Bench Press (Barbell)': parecido('Bench Press (Barbell)') }
    expect(mapa['Bench Press (Barbell)']).toBe('barbell-bench-press')
    expect(converter(strong, mapa, true)[0]).toMatchObject({ cor: 'vermelha', min: 65, ex: [{ id: 'barbell-bench-press', s: [[8, 27.2, 2]] }] })
    expect(converter(strong, {}, false)).toEqual([])
    const hevy = lerTreinos('"title","start_time","end_time","description","exercise_title","superset_id","exercise_notes","set_index","set_type","weight_kg","reps","distance_km","duration_seconds","rpe"\n"Pull","28 Dec 2025, 17:30","28 Dec 2025, 18:15","","Lat Pulldown (Cable)",,"",0,"warmup",20,12,,,\n"Pull","28 Dec 2025, 17:30","28 Dec 2025, 18:15","","Lat Pulldown (Cable)",,"",1,"normal",50,10,,,\n')!
    expect(hevy).toMatchObject({ semUnidade: false, treinos: [{ min: 45, series: [{ reps: 10, peso: 50, lb: false }] }] })
    expect(parecido('Lat Pulldown (Cable)')).toBe('lat-pulldown')
    const fit = lerTreinos('Date,Exercise,Category,Weight,Weight Unit,Reps,Distance,Distance Unit,Time\n2025-12-28,Plank,Abs,,,,,,0:01:00\n2025-12-28,Barbell Squat,Legs,220,lbs,5,,,\nsem data,Barbell Squat,Legs,1,kgs,5,,,\n')!
    expect(fit).toMatchObject({ perdidas: 1, semUnidade: false, treinos: [{ series: [{ seg: 60 }, { peso: 220, lb: true }] }] })
    expect(lerTreinos('nome,idade\nAna,30')).toBeNull()
  })
  it('não inventa par para nome estranho', () => expect(parecido('Zumba com a vizinha')).toBeNull())
  it('planilha abre no Excel em português e não vira fórmula', () => {
    const l = planilha([{ ...sessao('2026-12-01', [[8, 62.5, 1]]), nome: '=1+1' }]).split('\r\n')
    expect(l[1]).toBe("2026-12-01;'=1+1;40;Supino reto com barra;1;8;;62,5;1")
  })
  it('treino vai e volta por arquivo; arquivo estranho é recusado', () => {
    const dia = { nome: 'A', cor: 'azul' as const, itens: [item({ sup: true }), item({ ex: 'push-up' })] }
    expect(desempacotar(empacotar([dia]))).toEqual([dia])
    for (const x of ['', '{}', '[]', '{"tipo":"awesome-shape-treinos","dias":[null,{"itens":[{"ex":"nada"}]}]}']) expect(desempacotar(x), x).toBeNull()
  })
})

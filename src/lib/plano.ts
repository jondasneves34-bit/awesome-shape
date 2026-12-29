import { comCarga, ex, incomoda, porTempo, todos, type Dor, type Exercicio, type Sexo } from './base'

export type Objetivo = 'musculo' | 'forca' | 'condicionar' | 'saude'
export type Modo = 'musculacao' | 'calistenia' | 'mista'
export type Cor = 'vermelha' | 'azul' | 'amarela' | 'verde' | 'branca'
export interface Perfil {
  objetivo: Objetivo
  modo: Modo
  nivel: 1 | 2 | 3
  flexoes: number
  barras: number
  /** Dias da semana de treino, 0 é domingo. */
  dias: number[]
  minutos: number
  equip: string[]
  dores: Dor[]
  /** Triagem de saúde pediu avaliação: só mobilidade leve. */
  restrito: boolean
  /** O plano veio da conta, que não guarda dores nem saúde: falta perguntar. */
  conferir?: boolean
  sexo: Sexo
  hora: string
}
export interface Item {
  ex: string
  s: number
  lo: number
  hi: number
  /** Descanso em segundos. */
  r: number
  /** Repetições que devem sobrar. */
  rir: number
  esc?: string
  /** Feito em dupla com o próximo, sem descanso entre os dois. */
  sup?: boolean
}
/** Lugares no calendário: semana (0 é toda semana, 1 é a primeira do ciclo) e dia da semana (0 é domingo). */
export type Quando = [semana: number, dia: number][]
/** Sem `quando`, o treino segue a fila do plano. */
export interface Dia { nome: string; cor: Cor; itens: Item[]; quando?: Quando }

type Slot = 'agacha' | 'supino' | 'remada' | 'dobradica' | 'gluteo' | 'desenv' | 'puxada' | 'avanco' | 'peito2' | 'lateral' | 'posterior' | 'biceps' | 'triceps' | 'flexora' | 'extensora' | 'panturrilha' | 'core'
const COMPOSTO: Slot[] = ['agacha', 'supino', 'remada', 'dobradica', 'gluteo', 'desenv', 'puxada', 'avanco', 'peito2']

/** Escolhas com peso, da preferida para a alternativa. */
export const OPCOES: Record<Slot, string[]> = {
  agacha: ['barbell-squat', 'machine-leg-press', 'machine-hack-squat', 'smith-machine-squat', 'dumbbell-goblet-squat', 'kettlebell-goblet-squat', 'dumbbell-squat', 'band-squat'],
  supino: ['barbell-bench-press', 'dumbbell-bench-press', 'machine-chest-press', 'smith-machine-bench-press', 'cable-bench-press', 'floor-press', 'kettlebell-floor-press'],
  remada: ['machine-seated-cable-row', 'barbell-bent-over-row-overhand', 'dumbbell-single-arm-row', 'chest-supported-dumbbell-row', 'machine-neutral-row', 'kettlebell-row', 'band-row'],
  dobradica: ['barbell-romanian-deadlift', 'dumbbell-stiff-leg-deadlift', 'kettlebell-romanian-deadlift', 'cable-pull-through', 'band-romanian-deadlift'],
  gluteo: ['barbell-hip-thrust', 'machine-hip-thrust', 'kettlebell-hip-thrust', 'cable-pull-through', 'dumbbell-feet-elevated-glute-bridge', 'band-glute-bridge'],
  desenv: ['dumbbell-seated-overhead-press', 'barbell-overhead-press', 'selectorized-overhead-press-machine', 'standing-dumbbell-overhead-press', 'two-arm-kettlebell-military-press', 'band-overhead-press'],
  puxada: ['lat-pulldown', 'neutral-grip-lat-pulldown', 'machine-pulldown', 'dumbbell-pullover', 'band-kneeling-pulldown', 'band-seated-pulldown'],
  avanco: ['dumbbell-bulgarian-split-squat', 'dumbbell-reverse-lunge', 'dumbbell-walking-lunges', 'kettlebell-walking-lunges', 'bodyweight-reverse-lunge', 'walking-lunge', 'bodyweight-step-up'],
  peito2: ['dumbbell-incline-bench-press', 'incline-machine-chest-press', 'cable-pec-fly', 'machine-pec-fly', 'barbell-incline-bench-press', 'dumbbell-chest-fly', 'kettlebell-incline-bench-press'],
  lateral: ['dumbbell-lateral-raise', 'cable-low-single-arm-lateral-raise', 'machine-lateral-raise', 'band-lateral-raise'],
  posterior: ['cable-rope-face-pulls', 'reverse-pec-deck', 'dumbbell-rear-delt-fly', 'band-high-face-pull', 'prone-y-t-raises'],
  biceps: ['dumbbell-incline-curl', 'cable-bar-curl', 'ez-bar-curl', 'dumbbell-hammer-curl', 'barbell-curl', 'kettlebell-curl', 'band-curl', 'backpack-curls'],
  triceps: ['cable-rope-pushdown', 'cable-rope-overhead-tricep-extension', 'dumbbell-seated-overhead-tricep-extension', 'dumbbell-skullcrusher', 'ez-bar-skullcrusher', 'band-tricep-kickbacks', 'bench-dips'],
  flexora: ['seated-leg-curl', 'lying-leg-curl', 'dumbbell-leg-curl', 'stability-ball-leg-curl', 'band-leg-curl', 'towel-slide-leg-curl'],
  extensora: ['machine-leg-extension', 'machine-plate-loaded-leg-extension', 'wall-sit'],
  panturrilha: ['standing-calf-raise-machine', 'machine-seated-calf-raise', 'dumbbell-single-leg-calf-raise', 'single-leg-standing-calf-raise'],
  core: ['front-plank-on-elbows', 'kneeling-cable-crunch', 'dead-bug', 'elbow-side-plank', 'hollow-body-hold', 'bird-dog'],
}

interface Degrau { ex: string; lo: number; hi: number; eq?: string }
const g = (id: string, eq?: string, lo = 5, hi = 12): Degrau => ({ ex: id, lo, hi, eq })
/** Escadas de calistenia, do mais fácil ao mais difícil. */
export const ESCADAS: Record<string, { nome: string; degraus: Degrau[] }> = {
  flexao: { nome: 'Flexão', degraus: [g('wall-push', undefined, 10, 20), g('incline-push-up'), g('bodyweight-knee-push-ups'), g('push-up', undefined, 6, 15), g('diamond-push-ups'), g('decline-push-up', undefined, 6, 15), g('archer-push-up', undefined, 4, 8)] },
  mergulho: { nome: 'Mergulho', degraus: [g('bench-dips', undefined, 6, 15), g('parallel-bar-support-hold', 'paralelas', 15, 30), g('parallel-bar-dips', 'paralelas', 4, 12)] },
  ombro: { nome: 'Ombro', degraus: [g('pike-push-up', undefined, 5, 12)] },
  barra: { nome: 'Barra fixa', degraus: [g('dead-hang', 'barrafixa', 15, 40), g('scapular-pull-up', 'barrafixa', 6, 12), g('foot-assisted-pull-up', 'barrafixa'), g('slow-pull', 'barrafixa', 3, 6), g('chin-ups', 'barrafixa', 3, 8), g('pull-ups', 'barrafixa', 4, 10), g('l-sit-pull-up', 'barrafixa', 3, 8), g('muscle-up', 'barrafixa', 1, 5)] },
  remada: { nome: 'Remada', degraus: [g('towel-doorframe-row', undefined, 8, 15), g('inverted-row', 'barrafixa', 6, 15)] },
  pernas: { nome: 'Pernas', degraus: [g('bodyweight-box-squat', undefined, 8, 15), g('bodyweight-squat', undefined, 10, 20), g('bulgarian-split-squat', undefined, 6, 15), g('assisted-pistol-squat'), g('pistol-squat', undefined, 3, 8)] },
  posterior: { nome: 'Posterior e glúteo', degraus: [g('glute-bridge', undefined, 10, 20), g('single-leg-glute-bridge', undefined, 8, 15), g('towel-slide-leg-curl', undefined, 6, 12), g('eccentric-nordic-assisted', undefined, 3, 8), g('nordic-hamstring-curl', undefined, 3, 8)] },
  core: { nome: 'Abdômen', degraus: [g('dead-bug', undefined, 6, 12), g('front-plank-on-elbows', undefined, 20, 60), g('hollow-body-hold', undefined, 15, 40), g('hanging-knee-raises', 'barrafixa', 6, 12), g('hanging-leg-raise', 'barrafixa'), g('toes-to-bar', 'barrafixa', 4, 10), g('l-sit-hold-parallel-bars', 'paralelas', 8, 20)] },
}
const ESCADA_DO_SLOT: Partial<Record<Slot, string>> = { supino: 'flexao', peito2: 'mergulho', desenv: 'ombro', puxada: 'barra', remada: 'remada', agacha: 'pernas', dobradica: 'posterior', gluteo: 'posterior', core: 'core' }

const cabe = (d: Degrau, p: Perfil) => (!d.eq || p.equip.includes(d.eq)) && !incomoda(ex(d.ex), p.dores)

function degrauInicial(chave: string, p: Perfil): number {
  const n = (v: number, cortes: number[]) => cortes.filter((c) => v >= c).length
  if (chave === 'flexao') return n(p.flexoes, [1, 3, 8, 16, 25, 40])
  if (chave === 'barra') return n(p.barras, [0.5, 0.5, 1, 3, 6, 12, 20])
  if (chave === 'mergulho') return p.flexoes >= 20 ? 2 : p.flexoes >= 10 ? 1 : 0
  if (chave === 'remada') return p.nivel > 1 ? 1 : 0
  if (chave === 'ombro') return 0
  return [0, 1, 2][p.nivel - 1] + (chave === 'pernas' && p.nivel === 3 ? 1 : 0)
}

/** Degrau que cabe mais perto de `de`, andando em `passo`. Nulo quando não há. */
export function degrauPerto(chave: string, de: number, p: Perfil, passo: 1 | -1): Degrau | null {
  const { degraus } = ESCADAS[chave]
  for (let i = de; i >= 0 && i < degraus.length; i += passo) if (cabe(degraus[i], p)) return degraus[i]
  return null
}
const itemDaEscada = (chave: string, d: Degrau, p: Perfil): Item => ({ ex: d.ex, s: p.nivel === 1 ? 2 : 3, lo: d.lo, hi: d.hi, r: p.objetivo === 'forca' ? 150 : p.objetivo === 'condicionar' ? 60 : 90, rir: p.objetivo === 'musculo' ? 2 : 3, esc: chave })

export const disponivel = (e: Exercicio, p: Perfil) => e.nv <= p.nivel && e.eq.every((q) => p.equip.includes(q)) && !incomoda(e, p.dores)

/** Séries, repetições, descanso e folga por objetivo. Fontes em docs/projeto.md. */
export function prescrever(e: Exercicio, p: Perfil, composto: boolean): Item {
  const s = p.nivel === 1 ? 2 : 3
  if (porTempo(e)) return { ex: e.id, s, lo: 20, hi: 45, r: 60, rir: 2 }
  const [baixo, alto, r, rir] = {
    forca: composto ? (p.nivel === 1 ? [5, 8, 150, 3] : [3, 6, 180, 2]) : [8, 12, 90, 2],
    musculo: composto ? [6, 10, 90, 2] : [10, 15, 90, 1],
    condicionar: composto ? [10, 15, 60, 2] : [12, 15, 60, 2],
    saude: composto ? [8, 12, 90, 3] : [10, 15, 60, 3],
  }[p.objetivo]
  // Sem carga para ajustar, a faixa é mais larga e cresce com a progressão.
  const [lo, hi] = comCarga(e) ? [baixo, alto] : [8, 15]
  return { ex: e.id, s, lo, hi, r, rir }
}

/** Minutos de um dia inteiro. Na mobilidade é um movimento por minuto, sem montar nada. */
export const minutosDia = (d: Dia) => (d.cor === 'branca' ? d.itens.length : minutosDe(d.itens))
export function minutosDe(itens: Item[]): number {
  let seg = itens.length ? 120 : 0
  for (const i of itens) {
    const e = ex(i.ex)
    seg += 45 + i.s * ((porTempo(e) ? i.hi : i.hi * 3.5) * (e.u ? 2 : 1) + i.r)
  }
  return Math.round(seg / 60)
}

const MODELOS: Record<string, [nome: string, cor: Cor, slots: Slot[]]> = {
  A: ['Corpo todo, foco em agachar', 'verde', ['agacha', 'supino', 'remada', 'dobradica', 'desenv', 'core', 'biceps', 'panturrilha']],
  B: ['Corpo todo, foco em puxar', 'verde', ['dobradica', 'puxada', 'desenv', 'avanco', 'peito2', 'core', 'triceps', 'lateral']],
  C: ['Corpo todo, foco em glúteo', 'verde', ['avanco', 'supino', 'puxada', 'gluteo', 'remada', 'lateral', 'core', 'panturrilha']],
  supA: ['Superior, foco em empurrar', 'vermelha', ['supino', 'remada', 'desenv', 'puxada', 'peito2', 'lateral', 'triceps', 'biceps']],
  supB: ['Superior, foco em puxar', 'azul', ['puxada', 'peito2', 'remada', 'supino', 'posterior', 'biceps', 'triceps', 'lateral']],
  infA: ['Pernas, foco em agachar', 'amarela', ['agacha', 'dobradica', 'flexora', 'extensora', 'panturrilha', 'core', 'avanco']],
  infB: ['Pernas, foco em glúteo', 'amarela', ['gluteo', 'agacha', 'avanco', 'flexora', 'panturrilha', 'core']],
  emp: ['Empurrar', 'vermelha', ['supino', 'desenv', 'peito2', 'triceps', 'lateral', 'core']],
  pux: ['Puxar', 'azul', ['puxada', 'remada', 'posterior', 'biceps', 'core']],
  per: ['Pernas', 'amarela', ['agacha', 'dobradica', 'avanco', 'flexora', 'panturrilha', 'core']],
}
const DIVISAO: Record<number, string[]> = { 1: ['A'], 2: ['A', 'B'], 3: ['A', 'B', 'C'], 4: ['supA', 'infA', 'supB', 'infB'], 5: ['emp', 'pux', 'per', 'supA', 'infB'], 6: ['emp', 'pux', 'per', 'emp', 'pux', 'per'] }

export function gerar(p: Perfil): Dia[] {
  return p.restrito ? [] : montar(DIVISAO[Math.min(6, Math.max(1, p.dias.length))], p)
}

/** Divisões conhecidas, com os exercícios escolhidos para o equipamento e o nível da pessoa. */
export const PRONTOS: { nome: string; sobre: string; dias: string[] }[] = [
  { nome: 'Corpo todo', sobre: '3 treinos. Bom para quem treina de 2 a 3 dias.', dias: ['A', 'B', 'C'] },
  { nome: 'Superior e inferior', sobre: '4 treinos. Cada músculo duas vezes em 4 dias.', dias: ['supA', 'infA', 'supB', 'infB'] },
  { nome: 'Empurrar, puxar e pernas', sobre: '3 treinos. Pede de 5 a 6 dias para repetir a volta.', dias: ['emp', 'pux', 'per'] },
  { nome: '5×5', sobre: '2 treinos alternados, com poucos exercícios e séries de 5. Pede técnica firme.', dias: ['5a', '5b'] },
]
const CINCO: Record<string, Slot[]> = { '5a': ['agacha', 'supino', 'remada'], '5b': ['agacha', 'desenv', 'dobradica'] }
export function modelo(dias: string[], p: Perfil): Dia[] {
  if (!CINCO[dias[0]]) return montar(dias, p)
  return dias.map((c, k) => ({ nome: `5×5 ${'AB'[k]}`, cor: 'verde', itens: CINCO[c].flatMap((s) => { const i = escolher(s, 0, p, []); return i ? [comCarga(ex(i.ex)) ? { ...i, s: 5, lo: 5, hi: 5, r: 180, rir: 2 } : i] : [] }) }))
}

function montar(dias: string[], p: Perfil): Dia[] {
  const vezes: Partial<Record<Slot, number>> = {}
  return dias.map((chave) => {
    const [nome, cor, slots] = MODELOS[chave]
    const itens: Item[] = []
    const finaliza = p.objetivo === 'condicionar' ? final(p) : null
    const limite = p.minutos * 1.1 - (finaliza ? minutosDe([finaliza]) - 2 : 0)
    for (const slot of slots) {
      const k = vezes[slot] ?? 0
      const novo = escolher(slot, k, p, itens.map((i) => i.ex))
      if (!novo) continue
      if (itens.length >= 2 && minutosDe([...itens, novo]) > limite) continue
      vezes[slot] = k + 1
      itens.push(novo)
    }
    // Sobrou tempo: uma série a mais nos principais, para chegar perto de 10 por músculo na semana.
    if (p.nivel > 1 && p.objetivo !== 'saude') {
      for (const i of itens.slice(0, 4)) {
        i.s++
        if (minutosDe(itens) > limite) { i.s--; break }
      }
    }
    if (finaliza) itens.push(finaliza)
    return { nome, cor, itens }
  })
}

function escolher(slot: Slot, k: number, p: Perfil, usados: string[]): Item | null {
  const pesos = OPCOES[slot].map(ex).filter((e) => disponivel(e, p) && !usados.includes(e.id))
  let chave = ESCADA_DO_SLOT[slot]
  // Flexão pike pede base: menos de 8 flexões, o ombro já trabalha na flexão comum.
  if (chave === 'ombro' && p.flexoes < 8) chave = undefined
  if (chave === 'barra' && !p.equip.includes('barrafixa')) chave = 'remada'
  const de = chave ? degrauInicial(chave, p) : 0
  const degrau = chave ? (degrauPerto(chave, de, p, -1) ?? degrauPerto(chave, de, p, 1)) : null
  const escada = chave && degrau && !usados.includes(degrau.ex) ? itemDaEscada(chave, degrau, p) : null
  const querEscada = p.modo === 'calistenia' || (p.modo === 'mista' && k % 2 === 0)
  if (querEscada && escada) return escada
  if (p.modo === 'calistenia') {
    const livre = pesos.filter((e) => !comCarga(e))
    return livre.length ? prescrever(livre[k % livre.length], p, COMPOSTO.includes(slot)) : null
  }
  if (!pesos.length) return escada
  return prescrever(pesos[k % Math.min(3, pesos.length)], p, COMPOSTO.includes(slot))
}

function final(p: Perfil): Item | null {
  const e = ['assault-bike', 'elliptical', 'jumping-jack', 'mountain-climber', 'step-jack', 'march'].map(ex).find((x) => disponivel(x, p))
  return e ? { ex: e.id, s: p.minutos <= 20 ? 3 : 5, lo: 30, hi: 40, r: 30, rir: 2 } : null
}

/** Versão de até 10 minutos: os três primeiros exercícios, com no máximo duas séries. */
export function rapida(d: Dia): Dia {
  const itens: Item[] = []
  for (const i of d.itens.slice(0, 3)) {
    const novo = { ...i, s: Math.min(2, i.s), r: Math.min(60, i.r) }
    if (itens.length && minutosDe([...itens, novo]) > 11) break
    itens.push(novo)
  }
  return { ...d, itens }
}

const ROTINAS = [
  ['cat-camel', 'worlds-greatest-stretch', '90-90-hip-switches', 'open-book-rotation', 'frog-rock-backs'],
  ['quadruped-thoracic-rotation', 'half-kneeling-hip-flexor-rock', 'adductor-groin-stretch', 'standing-wall-shoulder-opening-stretch', 'knee-to-wall-ankle-dorsiflexion-test'],
  ['prone-press-up-spinal-extension', 'spiderman-stretch', 'seated-thoracic-extension-chest-opener', 'leg-swings-front-to-back', 'cat-camel'],
]
const sessentaSeg = (id: string): Item => ({ ex: id, s: 1, lo: 60, hi: 60, r: 0, rir: 5 })
export const mobilidade = (n: number): Dia => ({ nome: 'Mobilidade leve', cor: 'branca', itens: ROTINAS[n % ROTINAS.length].map(sessentaSeg) })
export const AQUECE: Record<Cor, string[]> = {
  vermelha: ['arm-circles-front-back', 'cat-camel', 'quadruped-thoracic-rotation'], azul: ['arm-circles-front-back', 'cat-camel', 'open-book-rotation'],
  amarela: ['leg-swings-front-to-back', 'bodyweight-squat-to-stand', 'half-kneeling-hip-flexor-rock'], verde: ['arm-circles-front-back', 'leg-swings-front-to-back', 'worlds-greatest-stretch'], branca: [],
}

/** Trocas que mantêm o trabalho: mesma família ou mesmo músculo principal, as mais parecidas primeiro. */
export function equivalentes(id: string, p: Perfil): Exercicio[] {
  const e = ex(id)
  const parecido = (o: Exercicio) => {
    const nos = new Map(o.m)
    const soma = e.m.reduce((t, [m, v]) => t + Math.min(v, nos.get(m) ?? 0), 0)
    return soma / Math.max(e.m.reduce((t, [, v]) => t + v, 0), o.m.reduce((t, [, v]) => t + v, 0)) + (o.familia === e.familia ? 0.3 : 0)
  }
  return todos().filter((o) => o.id !== id && o.p !== 'Mobility' && o.m[0][0] === e.m[0][0] && disponivel(o, p) && porTempo(o) === porTempo(e))
    .map((o) => [parecido(o), o] as const).sort((a, b) => b[0] - a[0]).slice(0, 12).map(([, o]) => o)
}

/** Séries semanais por músculo: direta vale 1, indireta vale 0,5. */
export function volume(itens: { ex: string; s: number }[]): Record<string, number> {
  const v: Record<string, number> = {}
  for (const { ex: id, s } of itens) {
    const e = ex(id)
    if (['mobilidade', 'cardio', 'natacao'].includes(e.familia)) continue
    for (const [m, parte] of e.m) {
      const peso = parte >= 0.95 ? 1 : parte >= 0.4 ? 0.5 : 0
      if (peso) v[m] = (v[m] ?? 0) + s * peso
    }
  }
  return v
}

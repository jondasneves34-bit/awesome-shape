import dados from '../data/exercicios.json'
import { ERROS } from '../data/erros'
import { FAMILIAS, familiaDe } from '../data/familias'

export type Sexo = 'male' | 'female'
export interface Exercicio {
  id: string
  /** Nome em português. */
  n: string
  en: string
  d?: string
  a?: string[]
  /** Músculo e parcela do esforço, de 0 a 1. */
  m: [string, number][]
  /** Erro comum: id no player, rótulo original, região. */
  e: [string, string, string][]
  q: number
  set: string
  eq: string[]
  nv: number
  p: string
  u: number
  gif?: number
  familia: string
  /** Criado pela pessoa: sem 3D, erros nem perguntas. */
  meu?: boolean
  medida?: Medida
  oculto?: boolean
}
export type Medida = 'carga' | 'corpo' | 'tempo'
/** Exercício criado pela pessoa. `oculto` some das listas, mas o histórico dele continua legível. */
export interface Proprio { id: string; n: string; m: string; eq: string[]; medida: Medida; d?: string; oculto?: boolean }

export const EXERCICIOS: Exercicio[] = (dados as unknown as Omit<Exercicio, 'familia'>[]).map((e) => ({ ...e, familia: familiaDe(e) }))
const POR_ID = new Map(EXERCICIOS.map((e) => [e.id, e]))
let meus: Exercicio[] = []
/** Põe os exercícios da pessoa ao lado dos da base. */
export function registrar(l: Proprio[]) {
  for (const e of meus) POR_ID.delete(e.id)
  meus = l.map((p) => ({ ...p, en: p.n, m: [[p.m, 1]], e: [], q: 0, set: '', nv: 1, p: '', u: 0, familia: 'proprio', meu: true }))
  for (const e of meus) POR_ID.set(e.id, e)
}
export const proprios = () => meus.filter((e) => !e.oculto)
export const todos = () => [...EXERCICIOS, ...proprios()]
export const existe = (id: string) => POR_ID.has(id)
export function ex(id: string): Exercicio {
  const e = POR_ID.get(id)
  if (!e) throw new Error(`Exercício desconhecido: ${id}`)
  return e
}
export const familia = (e: Exercicio) => FAMILIAS[e.familia]
export const erro = (rotulo: string) => ERROS[rotulo]

export const MUSCULOS: Record<string, string> = {
  Quads: 'Quadríceps', Glutes: 'Glúteos', Hamstrings: 'Posterior de coxa', Adductors: 'Adutores', Abductors: 'Abdutores',
  Calves: 'Panturrilhas', Tibialis: 'Tibial anterior', 'Hip Flexors': 'Flexores do quadril', Chest: 'Peito', Lats: 'Dorsais',
  'Upper Back': 'Meio das costas', Traps: 'Trapézio', 'Lower Back': 'Lombar', 'Front Delts': 'Ombro anterior',
  'Side Delts': 'Ombro lateral', 'Rear Delts': 'Ombro posterior', Biceps: 'Bíceps', Triceps: 'Tríceps', Forearms: 'Antebraços',
  Core: 'Abdômen', Obliques: 'Oblíquos', Neck: 'Pescoço',
}
export const EQUIPAMENTOS: Record<string, string> = {
  halter: 'Halteres', barra: 'Barra e anilhas', banco: 'Banco', rack: 'Suporte de agachamento', polia: 'Polia', maquina: 'Máquinas',
  kettlebell: 'Kettlebell', elastico: 'Elástico', barrafixa: 'Barra fixa', paralelas: 'Paralelas', fita: 'Fita de suspensão',
  caixote: 'Caixote ou degrau', bola: 'Bola', rolo: 'Rolo de espuma',
}

const TEMPO = /hold|plank$|elbows$|wall-sit|isometric|bear-crawl|single-leg-balance$|dead-hang|towel-hang|stretch(?!-variation)|side-plank$/
/** Exercícios medidos em segundos, não em repetições. */
export const porTempo = (e: Exercicio) => e.medida ? e.medida === 'tempo' : ['cardio', 'natacao', 'carregar'].includes(e.familia) || TEMPO.test(e.id)
/** Exercícios em que se anota carga. */
export const comCarga = (e: Exercicio) => e.medida ? e.medida === 'carga' :
  !porTempo(e) && (e.familia === 'carregar' || /weighted/.test(e.id) || e.eq.some((q) => ['halter', 'barra', 'polia', 'maquina', 'kettlebell'].includes(q))) && !/inverted-row|assisted/.test(e.id)

export type Dor = 'ombro' | 'lombar' | 'joelho' | 'punho'
export const DORES: Record<Dor, string> = { ombro: 'Ombro', lombar: 'Lombar', joelho: 'Joelho', punho: 'Punho' }
const EVITA: Record<Dor, [familias: string[], ids: RegExp]> = {
  ombro: [['desenvolvimento', 'mergulho', 'olimpico', 'remadaalta', 'crucifixo', 'pullover'], /behind|muscle-up|wide-grip-barbell-bench|pike|dislocates|pass-through|overhead|turkish|archer/],
  lombar: [['terra', 'dobradica', 'olimpico', 'balanco', 'extlombar', 'coreflexao'], /bent-over|pendlay|yates|underhand-barbell-row|t-bar-rows|barbell-squat|back-squat|front-squat|zercher|pause-squat|dragon|thruster|russian/],
  joelho: [['salto', 'avanco', 'unilateral', 'extensora'], /burpee|high-knees|running|jumping-jack|jump-rope|sprint|(^|-)run$|wall-sit|squat-thrust/],
  punho: [['flexao', 'olimpico'], /hand-plank|bear-crawl|front-squat|renegade|mountain-climber|burpee|bench-dips|bird-dog/],
}
export const incomoda = (e: Exercicio, dores: Dor[]) => dores.some((d) => EVITA[d][0].includes(e.familia) || EVITA[d][1].test(e.id))

export const semAcento = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

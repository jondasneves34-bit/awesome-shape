import type { Estado } from '../estado'
import { comCarga, ex, EXERCICIOS, MUSCULOS } from './base'
import { disponivel, ESCADAS, mobilidade, OPCOES, prescrever, volume, type Dia, type Quando } from './plano'
import { diaSemana, somar } from './sequencia'

/** O que está marcado para um dia. `i` é a posição no plano. */
export type Previsto = { tipo: 'plano'; dia: Dia; i: number } | { tipo: 'agenda'; dia: Dia } | { tipo: 'descanso' }

export const treinou = (e: Estado, d: string) => e.log.some((s) => s.d === d && s.tipo !== 'mobilidade')

/** Plano preso a dias da semana, vindo de uma ficha com calendário. */
export const temDiaFixo = (plano: Dia[]) => plano.some((d) => d.quando?.length)
/** De quantas semanas é o ciclo do plano. Um mês costuma ter 4 ou 5. */
export const semanasDo = (plano: Dia[]) => Math.max(1, ...plano.flatMap((d) => (d.quando ?? []).map(([s]) => s)))
/** Quantas vezes por semana o treino acontece, em média. */
export const vezesNaSemana = (d: Dia, semanas: number) => (d.quando ? d.quando.reduce((t, [s]) => t + (s ? 1 / semanas : 1), 0) : 1)
/** Em que semana do ciclo cai a data. Depois da última, volta à primeira. Nulo antes do começo. */
export function semanaDoCiclo(e: Pick<Estado, 'plano' | 'inicio'>, data: string): number | null {
  const n = e.inicio ? Math.round((Date.parse(semana(data)[0]) - Date.parse(semana(e.inicio)[0])) / 6048e5) : 0
  return n < 0 ? null : (n % semanasDo(e.plano)) + 1
}
/** Treino do plano marcado para a data, ou -1. A semana exata vence a de toda semana. */
export function noDia(e: Pick<Estado, 'plano' | 'inicio'>, data: string): number {
  const s = semanaDoCiclo(e, data), dia = diaSemana(data)
  if (s === null) return -1
  const acha = (n: number) => e.plano.findIndex((d) => d.quando?.some(([a, b]) => a === n && b === dia))
  const exata = acha(s)
  return exata >= 0 ? exata : acha(0)
}
/** Muda um treino de dia da semana. Quem estava lá fica com o lugar dele. */
export function mover<T extends { quando?: Quando }>(dias: T[], i: number, k: number, para: number): T[] {
  const [s, de] = dias[i].quando![k]
  return dias.map((d, n) => ({ ...d, quando: d.quando?.map(([a, b], m): [number, number] => (n === i && m === k ? [a, para] : b === para && (a === s || !a || !s) ? [a, de] : [a, b])) }))
}
/** Já fez nesta semana, adiantado: não volta a aparecer no dia marcado. */
function adiantou(e: Estado, i: number, d: string): boolean {
  const { nome } = e.plano[i], dias = semana(d)
  return dias.filter((x) => { const k = noDia(e, x); return k >= 0 && e.plano[k].nome === nome }).length === 1 && e.log.some((s) => s.nome === nome && s.d >= dias[0] && s.d < d)
}
/** O próximo treino do plano, de amanhã em diante. */
export const proximo = (e: Estado, hoje: string) => { for (const [d, x] of previstos(e, hoje, 7 * semanasDo(e.plano) + 8)) if (d > hoje && x.tipo === 'plano') return x; return null }
/** Treinos de dia fixo que passaram nesta semana sem serem feitos. */
export const perdidos = (e: Estado, hoje: string) => (temDiaFixo(e.plano) ? semana(hoje).filter((d) => d < hoje).flatMap((d) => { const i = noDia(e, d); return i >= 0 && !e.log.some((s) => s.nome === e.plano[i].nome && s.d >= semana(hoje)[0]) ? [i] : [] }) : [])

/** Do dia de hoje em diante. O plano é uma fila: o que você marcou por conta própria não gasta a vez dele. */
export function previstos(e: Estado, hoje: string, n: number): Map<string, Previsto> {
  const saida = new Map<string, Previsto>()
  let prox = e.prox
  const fixo = temDiaFixo(e.plano)
  for (let k = 0; k < n; k++) {
    const d = somar(hoje, k)
    if (e.agenda[d]) saida.set(d, { tipo: 'agenda', dia: e.agenda[d] })
    else if (fixo) {
      const i = noDia(e, d)
      saida.set(d, i >= 0 && !(k === 0 && treinou(e, d)) && !adiantou(e, i, d) ? { tipo: 'plano', dia: e.plano[i], i } : { tipo: 'descanso' })
    } else if (e.plano.length && e.perfil!.dias.includes(diaSemana(d)) && !(k === 0 && treinou(e, d))) {
      const i = prox++ % e.plano.length
      saida.set(d, { tipo: 'plano', dia: e.plano[i], i })
    } else saida.set(d, { tipo: 'descanso' })
  }
  return saida
}

/** Segunda a domingo. `s` = 1 é a semana que vem. */
export const semana = (hoje: string, s = 0) => Array.from({ length: 7 }, (_, i) => somar(hoje, i - ((diaSemana(hoje) + 6) % 7) + 7 * s))

/** Uma semana leve a cada `cada` semanas, contando a partir da semana de `de`. */
export function semanaLeve(e: Pick<Estado, 'leve'>, hoje: string): boolean {
  if (!e.leve) return false
  const n = Math.round((Date.parse(semana(hoje)[0]) - Date.parse(semana(e.leve.de)[0])) / 6048e5)
  return n > 0 && (n + 1) % e.leve.cada === 0
}

/** Regiões que o treino mira: primeiro o alvo de cada exercício, depois quem mais ajuda. */
export function regioes(d: Dia, n = 4): string[] {
  const v = volume(d.itens)
  const alvos = d.itens.map((i) => ex(i.ex).m[0][0]).filter((m) => v[m])
  return [...new Set([...alvos, ...Object.keys(v).sort((a, b) => v[b] - v[a])])].slice(0, n).map((m) => MUSCULOS[m])
}

const GRANDES = ['Chest', 'Lats', 'Upper Back', 'Quads', 'Hamstrings', 'Glutes', 'Side Delts', 'Rear Delts', 'Biceps', 'Triceps', 'Calves', 'Core']
const CONHECIDOS = [...Object.values(OPCOES).flat(), ...Object.values(ESCADAS).flatMap((x) => x.degraus.map((g) => g.ex))]
const CARDIO = ['incline-treadmill-walk', 'upright-stationary-bike', 'elliptical', 'steady-state-rowing-machine', 'shadow-boxing', 'step-jack', 'march']
const junta = (l: string[]) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} e ${l[l.length - 1]}` : l[0])

export interface Sugestao { dia: Dia; porque: string }
/** Ideias para um dia livre, olhando o que vem antes e depois dele e o que falta na semana. */
export function sugerir(e: Estado, data: string, hoje: string): Sugestao[] {
  const p = e.perfil!
  const leve: Sugestao = { dia: { ...mobilidade(Number(data.slice(-2))) }, porque: 'Mantém a sequência e solta as articulações sem cansar.' }
  if (p.restrito) return [leve]
  const fila = previstos(e, hoje, 21)
  const doDia = (d: string) => {
    const x = fila.get(d)
    if (x && x.tipo !== 'descanso') return volume(x.dia.itens)
    return volume(e.log.filter((s) => s.d === d).flatMap((s) => s.ex.map((y) => ({ ex: y.id, s: y.s.length }))))
  }
  const vizinhos = [somar(data, -1), somar(data, 1)].map(doDia)
  const ocupado = (m: string) => vizinhos.some((v) => (v[m] ?? 0) >= 2)
  const semanal = volume(e.plano.flatMap((d) => d.itens))
  const faltam = GRANDES.filter((m) => !ocupado(m)).sort((a, b) => (semanal[a] ?? 0) - (semanal[b] ?? 0))

  const itens: Dia['itens'] = []
  const usados: string[] = []
  const giro = Number(data.slice(-2))
  for (const m of faltam) {
    if (itens.length === 5) break
    const serve = (id: string) => { const x = ex(id); return x.m[0][0] === m && disponivel(x, p) && !(p.modo === 'calistenia' && comCarga(x)) && !itens.some((i) => i.ex === id) }
    let lista = CONHECIDOS.filter(serve)
    if (!lista.length) lista = EXERCICIOS.filter((x) => ['Cardio', 'Mobility', 'Stretch'].indexOf(x.p) < 0 && serve(x.id)).map((x) => x.id)
    if (!lista.length) continue
    itens.push({ ...prescrever(ex(lista[giro % lista.length]), p, false), s: p.nivel === 1 ? 2 : 3 })
    usados.push(MUSCULOS[m].toLowerCase())
  }
  const amanha = fila.get(somar(data, 1))
  const cedo = vizinhos.every((v) => Object.keys(v).length > 0)
  const lista: Sugestao[] = []
  if (itens.length >= 3) lista.push({ dia: { nome: 'Reforço sob medida', cor: 'verde', itens }, porque: `${junta(usados.slice(0, 3))} têm menos séries na sua semana${amanha && amanha.tipo !== 'descanso' ? ` e não atrapalham o treino do dia seguinte (${amanha.dia.nome.toLowerCase()})` : ''}.`.replace(/^./, (c) => c.toUpperCase()) })
  const cardio = CARDIO.map(ex).filter((x) => disponivel(x, p))[0]
  if (cardio) {
    const min = p.nivel === 1 ? 15 : p.nivel === 2 ? 20 : 30
    lista.push({ dia: { nome: 'Cardio leve', cor: 'verde', itens: [{ ex: cardio.id, s: 1, lo: 600, hi: min * 60, r: 0, rir: 5 }] }, porque: `${min} minutos em ritmo de conversa: ganha fôlego sem roubar força do próximo treino.` })
  }
  // Entre dois dias de treino, o corpo rende mais com algo leve.
  return cedo ? [leve, ...lista.reverse()] : [...lista, leve]
}

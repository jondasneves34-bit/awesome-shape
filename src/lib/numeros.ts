import type { Estado, Sessao } from '../estado'
import { previstos } from './agenda'
import { ex } from './base'
import { volume } from './plano'
import { somar } from './sequencia'

type PorMusculo = Record<string, number>
const itensDe = (l: Sessao[]) => l.flatMap((s) => s.ex.map((x) => ({ ex: x.id, s: x.s.length })))
export const kgDe = (s: Sessao) => s.ex.reduce((t, x) => t + x.s.reduce((u, [r, k]) => u + r * k, 0), 0)
export const diasEntre = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5)

export const seriesFeitas = (e: Estado, hoje: string) => volume(itensDe(e.log.filter((s) => s.d > somar(hoje, -7))))
export const seriesPlanejadas = (e: Estado, hoje: string) => volume([...previstos(e, hoje, 7).values()].flatMap((x) => (x.tipo === 'descanso' ? [] : x.dia.itens)))

/** Dez séries no mesmo dia valem 100%. A cada 36 horas, metade do cansaço vai embora. */
const CHEIO = 10
const resta = (dias: number) => 0.5 ** ((dias * 24) / 36)
/** Estimativa, de 0 a 100. shortcut: não mede sono nem dor, trocar quando o app perguntar como a pessoa acordou. */
export function fadiga(e: Estado, hoje: string): PorMusculo {
  const v: PorMusculo = {}
  for (const s of e.log) {
    const n = diasEntre(s.d, hoje)
    if (n < 0 || n > 7) continue
    for (const [m, q] of Object.entries(volume(itensDe([s])))) v[m] = (v[m] ?? 0) + (q / CHEIO) * 100 * resta(n)
  }
  return Object.fromEntries(Object.entries(v).map(([m, x]) => [m, Math.min(100, Math.round(x))]).filter(([, x]) => (x as number) > 0))
}
/** O ponto mais alto de cansaço nos próximos sete dias, se o plano for cumprido. */
export function fadigaPlanejada(e: Estado, hoje: string): PorMusculo {
  const agora: PorMusculo = { ...fadiga(e, hoje) }
  const pico: PorMusculo = {}
  for (const x of previstos(e, hoje, 7).values()) {
    if (x.tipo !== 'descanso') for (const [m, q] of Object.entries(volume(x.dia.itens))) agora[m] = (agora[m] ?? 0) + (q / CHEIO) * 100
    for (const m in agora) { pico[m] = Math.min(100, Math.max(pico[m] ?? 0, Math.round(agora[m]))); agora[m] *= resta(1) }
  }
  return Object.fromEntries(Object.entries(pico).filter(([, x]) => x > 0))
}

/** Carga máxima estimada para uma repetição (Epley). Acima de 12 repetições a conta deixa de valer. */
export const umaRep = (reps: number, kg: number) => (reps > 0 && reps <= 12 ? kg * (reps === 1 ? 1 : 1 + reps / 30) : 0)
const guarda = (v: PorMusculo, id: string, x: number) => { const m = ex(id).m[0][0]; if (x > 0) v[m] = Math.max(v[m] ?? 0, Math.round(x)) }
export function forca(e: Estado, hoje: string, de = 0): PorMusculo {
  const v: PorMusculo = {}
  for (const s of e.log) if (s.d <= somar(hoje, -30 * de) && s.d > somar(hoje, -30 * (de + 1))) for (const x of s.ex) for (const [r, k] of x.s) guarda(v, x.id, umaRep(r, k))
  return v
}
/** A força que a próxima carga do plano pede. */
export function forcaPlanejada(e: Estado): PorMusculo {
  const v: PorMusculo = {}
  for (const i of e.plano.flatMap((d) => d.itens)) guarda(v, i.ex, umaRep(Math.min(12, i.hi), e.cargas[i.ex]?.kg ?? 0))
  return v
}

export interface Tempo { sessao: number; sessoes: number; serie: number; porEx: { id: string; seg: number; serie: number; vezes: number }[] }
/** Médias dos últimos 30 dias. O tempo de cada exercício vem dos toques em "Concluir série". */
export function tempos(e: Estado, hoje: string): Tempo | null {
  const l = e.log.filter((s) => s.d > somar(hoje, -30) && s.tipo !== 'mobilidade')
  if (!l.length) return null
  const m = new Map<string, { seg: number; series: number; vezes: number }>()
  for (const s of l) for (const x of s.ex) if (x.t) { const o = m.get(x.id) ?? { seg: 0, series: 0, vezes: 0 }; m.set(x.id, { seg: o.seg + x.t, series: o.series + x.s.length, vezes: o.vezes + 1 }) }
  const todos = [...m.values()]
  const series = todos.reduce((t, x) => t + x.series, 0)
  return {
    sessao: Math.round(l.reduce((t, s) => t + s.min, 0) / l.length), sessoes: l.length, serie: series ? Math.round(todos.reduce((t, x) => t + x.seg, 0) / series) : 0,
    porEx: [...m].map(([id, x]) => ({ id, seg: Math.round(x.seg / x.vezes), serie: Math.round(x.seg / x.series), vezes: x.vezes })).sort((a, b) => b.seg - a.seg),
  }
}

import type { Estado, Sessao } from '../estado'
import { semana } from './agenda'
import { ex, existe, porTempo } from './base'
import { kgDe, umaRep } from './numeros'
import type { Dia } from './plano'
import type { Serie } from './progresso'
import { recordesDe } from './treino'

export interface Periodo { /** Segunda-feira da semana, ou o mês. */ de: string; dias: number; kg: number; reps: number; min: number; rec: number }
/** Melhor série de um exercício. */
export type Melhor = [id: string, reps: number, kg: number]
export interface Ultimo { d: string; nome: string; min: number; kg: number; ex: Melhor[] }
/** Tudo o que os amigos podem comparar. Peso do corpo não entra. */
export interface Numeros { semana: Periodo; mes: Periodo; marcas: Melhor[]; ultimo: Ultimo | null }

const deForca = (s: Sessao) => s.tipo !== 'mobilidade'
const maior = (a: Serie, b: Serie) => (umaRep(b[0], b[1]) || b[1]) - (umaRep(a[0], a[1]) || a[1]) || b[0] - a[0]
export const melhorSerie = (l: Serie[]) => [...l].sort(maior)[0]
/** Só exercícios da base: os criados pela pessoa não existem no app dos amigos. */
const melhores = (l: Sessao[]): Melhor[] => {
  const m = new Map<string, Serie[]>()
  for (const x of l.flatMap((s) => s.ex)) if (x.s.length && !ex(x.id).meu) m.set(x.id, [...(m.get(x.id) ?? []), ...x.s])
  return [...m].map(([id, s]) => { const [r, k] = melhorSerie(s); return [id, r, k] })
}

export function periodo(e: Pick<Estado, 'log'>, de: string, dentro: (d: string) => boolean): Periodo {
  const l = e.log.map((s, i) => [s, i] as const).filter(([s]) => deForca(s) && dentro(s.d))
  return {
    de, dias: new Set(l.map(([s]) => s.d)).size, kg: Math.round(l.reduce((t, [s]) => t + kgDe(s), 0)), min: l.reduce((t, [s]) => t + s.min, 0),
    reps: l.reduce((t, [s]) => t + s.ex.reduce((u, x) => u + (porTempo(ex(x.id)) ? 0 : x.s.reduce((v, [r]) => v + r, 0)), 0), 0),
    rec: l.reduce((t, [s, i]) => t + recordesDe(e.log.slice(0, i), s).length, 0),
  }
}
export function numerosDe(e: Pick<Estado, 'log'>, hoje: string): Numeros {
  const dias = semana(hoje)
  const mes = hoje.slice(0, 7)
  const l = e.log.filter(deForca)
  const vezes = new Map<string, number>()
  for (const x of l.flatMap((s) => s.ex)) vezes.set(x.id, (vezes.get(x.id) ?? 0) + 1)
  const u = l.at(-1)
  return {
    semana: periodo(e, dias[0], (d) => dias.includes(d)), mes: periodo(e, mes, (d) => d.startsWith(mes)),
    // Os 40 mais treinados: são os que têm chance de par com um amigo.
    marcas: melhores(l).sort((a, b) => vezes.get(b[0])! - vezes.get(a[0])!).slice(0, 40),
    ultimo: u ? { d: u.d, nome: u.nome.slice(0, 40), min: u.min, kg: Math.round(kgDe(u)), ex: melhores([u]).slice(0, 12) } : null,
  }
}

/** Números vindos de outra pessoa: nada é confiável até passar por aqui. */
export function lerNumeros(x: unknown): Numeros | null {
  const o = x as Numeros
  if (!o || typeof o !== 'object') return null
  const n = (v: unknown, max: number) => Math.min(max, Math.max(0, Number(v) || 0))
  const per = (p: Periodo | undefined): Periodo => ({ de: String(p?.de ?? ''), dias: n(p?.dias, 31), kg: n(p?.kg, 1e7), reps: n(p?.reps, 1e6), min: n(p?.min, 45000), rec: n(p?.rec, 1000) })
  const lista = (l: unknown): Melhor[] => (Array.isArray(l) ? l : []).filter((m) => Array.isArray(m) && typeof m[0] === 'string' && existe(m[0]) && !ex(m[0]).meu).slice(0, 40).map((m) => [m[0], n(m[1], 7200), n(m[2], 1000)])
  const u = o.ultimo
  return { semana: per(o.semana), mes: per(o.mes), marcas: lista(o.marcas), ultimo: u && /^\d{4}-\d\d-\d\d$/.test(u.d) ? { d: u.d, nome: String(u.nome).slice(0, 40), min: n(u.min, 1440), kg: n(u.kg, 1e6), ex: lista(u.ex) } : null }
}

export type Medida = 'seguidos' | 'dias' | 'kg' | 'reps' | 'min' | 'rec'
export const MEDIDAS: Record<Medida, string> = { dias: 'Dias treinados', seguidos: 'Dias seguidos', kg: 'Carga total', reps: 'Repetições', min: 'Tempo de treino', rec: 'Recordes pessoais' }
/** Número de uma semana ou mês que já passou vale zero: a pessoa ainda não treinou neste. */
export function valorDe(n: Numeros | null, seguidos: number, m: Medida, qual: 'semana' | 'mes', hoje: string): number | null {
  if (m === 'seguidos') return seguidos
  if (!n) return null
  const p = n[qual]
  return p.de === (qual === 'semana' ? semana(hoje)[0] : hoje.slice(0, 7)) ? p[m] : 0
}
/** Do maior para o menor. Empate divide o lugar; quem não compara fica no fim, sem lugar. */
export function classificar<T>(l: { quem: T; valor: number | null }[]): { quem: T; valor: number | null; lugar: number }[] {
  return [...l].sort((a, b) => (b.valor ?? -1) - (a.valor ?? -1)).map((x) => ({ ...x, lugar: x.valor === null ? 0 : 1 + l.filter((o) => (o.valor ?? -1) > x.valor!).length }))
}
/** Exercícios que os dois já fizeram, na ordem dos meus mais treinados. */
export const emComum = (a: Numeros, b: Numeros) => a.marcas.flatMap((m) => { const o = b.marcas.find((x) => x[0] === m[0]); return o ? [{ id: m[0], eu: [m[1], m[2]] as Serie, outro: [o[1], o[2]] as Serie }] : [] })
export const ganha = (a: Serie, b: Serie) => Math.sign(maior(b, a))

/** O treino feito, no formato de treino para outra pessoa fazer. */
export const comoTreino = (s: Sessao): Dia => ({ nome: s.nome, cor: s.cor, itens: s.ex.filter((x) => x.s.length).map((x) => { const r = x.s.map((y) => y[0]); return { ex: x.id, s: Math.min(8, x.s.length), lo: Math.min(...r), hi: Math.max(...r), r: 90, rir: 2 } }) })

import type { Estado, Sessao } from '../estado'
import { semana } from './agenda'
import { ex, existe, porTempo } from './base'
import { kgDe, umaRep } from './numeros'
import type { Dia } from './plano'
import type { Serie } from './progresso'
import { recordesDe } from './treino'

export interface Periodo { /** Segunda-feira da semana, ou o mês. */ de: string; dias: number; kg: number; reps: number; min: number; rec: number; /** Quão perto do melhor da própria pessoa foram as séries, de 0 a 100. */ esf: number; /** Segundos por exercício, em média. */ tex: number }
/** Melhor série de um exercício. */
export type Melhor = [id: string, reps: number, kg: number]
export interface Ultimo { d: string; nome: string; min: number; kg: number; ex: Melhor[] }
/** Tudo o que os amigos podem comparar. Peso do corpo não entra. */
export interface Numeros { semana: Periodo; mes: Periodo; marcas: Melhor[]; ultimo: Ultimo | null }

const media = (l: number[]) => (l.length ? Math.round(l.reduce((t, n) => t + n, 0) / l.length) : 0)
const deForca = (s: Sessao) => s.tipo !== 'mobilidade'
const maior = (a: Serie, b: Serie) => (umaRep(b[0], b[1]) || b[1]) - (umaRep(a[0], a[1]) || a[1]) || b[0] - a[0]
export const melhorSerie = (l: Serie[]) => [...l].sort(maior)[0]
/** Só exercícios da base: os criados pela pessoa não existem no app dos amigos. */
const melhores = (l: Sessao[]): Melhor[] => {
  const m = new Map<string, Serie[]>()
  for (const x of l.flatMap((s) => s.ex)) if (x.s.length && !ex(x.id).meu) m.set(x.id, [...(m.get(x.id) ?? []), ...x.s])
  return [...m].map(([id, s]) => { const [r, k] = melhorSerie(s); return [id, r, k] })
}

/** Força de uma série: a carga corrigida pelas repetições ou, sem carga, as repetições ou os segundos. */
const valor = ([r, k]: Serie) => (k > 0 ? k * (1 + Math.min(r, 30) / 30) : r)
/** Compara cada série com a melhor da própria pessoa naquele exercício. Assim, quem levanta menos disputa de igual para igual. */
function intensidade(tudo: Sessao[], l: Sessao[]): number {
  const melhor = new Map<string, number>()
  const chave = (id: string, s: Serie) => `${id}|${s[1] > 0}`
  for (const x of tudo.flatMap((s) => s.ex)) for (const s of x.s) melhor.set(chave(x.id, s), Math.max(melhor.get(chave(x.id, s)) ?? 0, valor(s)))
  const partes = l.flatMap((s) => s.ex).flatMap((x) => x.s.map((s) => valor(s) / (melhor.get(chave(x.id, s)) || 1)))
  return partes.length ? Math.round((partes.reduce((t, n) => t + n, 0) / partes.length) * 100) : 0
}

export function periodo(e: Pick<Estado, 'log'>, de: string, dentro: (d: string) => boolean): Periodo {
  const l = e.log.map((s, i) => [s, i] as const).filter(([s]) => deForca(s) && dentro(s.d))
  return {
    de, dias: new Set(l.map(([s]) => s.d)).size, kg: Math.round(l.reduce((t, [s]) => t + kgDe(s), 0)), min: l.reduce((t, [s]) => t + s.min, 0),
    reps: l.reduce((t, [s]) => t + s.ex.reduce((u, x) => u + (porTempo(ex(x.id)) ? 0 : x.s.reduce((v, [r]) => v + r, 0)), 0), 0),
    rec: l.reduce((t, [s, i]) => t + recordesDe(e.log.slice(0, i), s).length, 0),
    esf: intensidade(e.log.filter(deForca), l.map(([s]) => s)), tex: media(l.flatMap(([s]) => s.ex.flatMap((x) => (x.t ? [x.t] : [])))),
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
  const per = (p: Periodo | undefined): Periodo => ({ de: String(p?.de ?? ''), dias: n(p?.dias, 31), kg: n(p?.kg, 1e7), reps: n(p?.reps, 1e6), min: n(p?.min, 45000), rec: n(p?.rec, 1000), esf: n(p?.esf, 100), tex: n(p?.tex, 7200) })
  const lista = (l: unknown): Melhor[] => (Array.isArray(l) ? l : []).filter((m) => Array.isArray(m) && typeof m[0] === 'string' && existe(m[0]) && !ex(m[0]).meu).slice(0, 40).map((m) => [m[0], n(m[1], 7200), n(m[2], 1000)])
  const u = o.ultimo
  return { semana: per(o.semana), mes: per(o.mes), marcas: lista(o.marcas), ultimo: u && /^\d{4}-\d\d-\d\d$/.test(u.d) ? { d: u.d, nome: String(u.nome).slice(0, 40), min: n(u.min, 1440), kg: n(u.kg, 1e6), ex: lista(u.ex) } : null }
}

/** Pontos do grupo, de 0 a 100: 40 pela sequência, 40 pela intensidade e 20 pelo tempo por exercício. */
export interface Pontos { total: number; sequencia: number; intensidade: number; tempo: number }
export const REGRAS = { sequencia: 40, intensidade: 40, tempo: 20, /** Dias seguidos para a nota cheia. */ dias: 30 }
/** De 3 a 8 minutos por exercício vale a nota cheia: correr corta o descanso, e demorar demais esfria. */
const ritmo = (seg: number) => { const m = seg / 60; return m <= 1 || m >= 15 ? 0 : m < 3 ? (m - 1) / 2 : m <= 8 ? 1 : (15 - m) / 7 }
export function pontosDe(n: Numeros, seguidos: number, qual: 'semana' | 'mes', hoje: string): Pontos {
  const [esf, tex] = [valorDe(n, seguidos, 'esf', qual, hoje)!, valorDe(n, seguidos, 'tex', qual, hoje)!]
  const sequencia = Math.round((REGRAS.sequencia * Math.min(seguidos, REGRAS.dias)) / REGRAS.dias)
  // Metade do seu melhor vale zero, e o seu melhor vale tudo.
  const intensidade = Math.round(REGRAS.intensidade * Math.max(0, (esf - 50) / 50))
  const tempo = Math.round(REGRAS.tempo * ritmo(tex))
  return { sequencia, intensidade, tempo, total: sequencia + intensidade + tempo }
}

export type Medida = 'pontos' | 'seguidos' | 'dias' | 'kg' | 'reps' | 'min' | 'rec' | 'esf' | 'tex'
export const MEDIDAS: Record<Medida, string> = { pontos: 'Pontos', dias: 'Dias treinados', seguidos: 'Dias seguidos', esf: 'Intensidade', tex: 'Tempo por exercício', kg: 'Carga total', reps: 'Repetições', min: 'Tempo de treino', rec: 'Recordes pessoais' }
/** Número de uma semana ou mês que já passou vale zero: a pessoa ainda não treinou neste. */
export function valorDe(n: Numeros | null, seguidos: number, m: Medida, qual: 'semana' | 'mes', hoje: string): number | null {
  if (m === 'seguidos') return seguidos
  if (!n) return null
  if (m === 'pontos') return pontosDe(n, seguidos, qual, hoje).total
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

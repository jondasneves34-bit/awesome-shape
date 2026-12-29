import { semanasDo, vezesNaSemana } from './agenda'
import type { Estado } from '../estado'
import { treinou } from './agenda'
import { MUSCULOS } from './base'
import { kgDe } from './numeros'
import { volume } from './plano'
import { diaSemana, somar } from './sequencia'

export type TipoDesafio = 'treinos' | 'seguidos' | 'musculo' | 'kg' | 'series' | 'mobilidade' | 'tecnica'
export interface Desafio { id: TipoDesafio; meta: number; m?: string }
/** Desafios fixos até o mês virar. `aulas` é quantos movimentos a pessoa já tinha entendido quando ele começou. */
export interface Mes { mes: string; aulas: number; lista: Desafio[] }

const doMes = (e: Estado, mes: string) => e.log.filter((s) => s.d.startsWith(mes))
const nSeries = (l: Estado['log']) => l.reduce((t, s) => t + (s.tipo === 'mobilidade' ? 0 : s.ex.reduce((u, x) => u + x.s.length, 0)), 0)
const itens = (l: Estado['log']) => l.flatMap((s) => s.ex.map((x) => ({ ex: x.id, s: x.s.length })))
/** Maior número de dias seguidos na lista. Dia segurado por presilha não soma nem quebra. */
export function maiorCorrida(feitos: string[], seguros: string[]): number {
  const f = new Set(feitos)
  let melhor = 0, n = 0, antes = ''
  for (const d of [...new Set([...feitos, ...seguros])].sort()) {
    if (antes && somar(antes, 1) !== d) n = 0
    if (f.has(d)) melhor = Math.max(melhor, ++n)
    antes = d
  }
  return melhor
}

/** Metas a partir dos últimos 30 dias: um pouco além do que a pessoa fez, nunca além do que o plano pede. */
export function criarMes(e: Estado, hoje: string): Mes {
  const p = e.perfil!
  const mes = hoje.slice(0, 7)
  const dias: string[] = []
  for (let d = hoje; d.startsWith(mes); d = somar(d, 1)) dias.push(d)
  const parte = dias.length / 30
  const antes = e.log.filter((s) => s.d >= somar(hoje, -30) && s.d < hoje)
  const lista: Desafio[] = []
  const treinos = e.plano.length ? dias.filter((d) => p.dias.includes(diaSemana(d))).length : 0
  if (treinos) {
    const fez = new Set(antes.filter((s) => s.tipo !== 'mobilidade').map((s) => s.d)).size
    lista.push({ id: 'treinos', meta: Math.min(treinos, Math.max(1, Math.ceil(treinos * 0.6), Math.ceil(fez * 1.1 * parte))) })
  }
  const corrida = maiorCorrida(antes.map((s) => s.d), e.seguros)
  lista.push({ id: 'seguidos', meta: Math.min(dias.length, Math.max(3, corrida + 2)) })
  if (treinos) {
    const semanas = treinos / p.dias.length
    // Um plano de mês tem várias semanas: aqui vale a média de uma.
    const porSemana = e.plano.flatMap((d) => { const v = vezesNaSemana(d, semanasDo(e.plano)); return d.itens.map((i) => ({ ...i, s: i.s * v })) })
    const plano = Object.entries(volume(porSemana)).filter(([m, n]) => m in MUSCULOS && n >= 3)
    const feito = volume(itens(antes))
    // O músculo que ficou mais para trás em relação ao plano.
    const fraco = plano.sort((a, b) => (feito[a[0]] ?? 0) / a[1] - (feito[b[0]] ?? 0) / b[1] || a[1] - b[1])[0]
    if (fraco) lista.push({ id: 'musculo', m: fraco[0], meta: Math.max(2, Math.round(fraco[1] * semanas * 0.8)) })
    const kg = antes.reduce((t, s) => t + kgDe(s), 0)
    if (kg * parte >= 500) lista.push({ id: 'kg', meta: Math.ceil((kg * parte * 1.05) / 100) * 100 })
    else lista.push({ id: 'series', meta: Math.max(3, Math.round(porSemana.reduce((t, i) => t + i.s, 0) * semanas * 0.8)) })
  }
  lista.push({ id: 'mobilidade', meta: Math.max(1, Math.round(4 * parte)) }, { id: 'tecnica', meta: Math.max(1, Math.round((e.aulas.length > 10 ? 6 : 4) * parte)) })
  return { mes, aulas: e.aulas.length, lista }
}

export function andamento(e: Estado, d: Desafio): number {
  const mes = e.desafios!.mes
  const l = doMes(e, mes)
  const v = {
    treinos: () => new Set(l.filter((s) => treinou(e, s.d)).map((s) => s.d)).size,
    seguidos: () => maiorCorrida(l.map((s) => s.d), e.seguros),
    musculo: () => volume(itens(l))[d.m!] ?? 0,
    kg: () => Math.round(l.reduce((t, s) => t + kgDe(s), 0)),
    series: () => nSeries(l),
    mobilidade: () => l.filter((s) => s.tipo === 'mobilidade').length,
    tecnica: () => e.aulas.length - e.desafios!.aulas,
  }[d.id]()
  return Math.min(d.meta, v)
}
const n = (x: number) => x.toLocaleString('pt-BR')
export const TEXTO: Record<TipoDesafio, (d: Desafio) => string> = {
  treinos: (d) => (d.meta === 1 ? 'Fazer 1 treino' : `Treinar em ${d.meta} dias`),
  seguidos: (d) => `Emendar ${d.meta} dias seguidos`,
  musculo: (d) => `Somar ${n(d.meta)} séries de ${MUSCULOS[d.m!].toLowerCase()}`,
  kg: (d) => `Levantar ${n(d.meta)} kg no total`,
  series: (d) => `Completar ${d.meta} séries`,
  mobilidade: (d) => (d.meta === 1 ? 'Fazer 1 sessão de mobilidade' : `Fazer ${d.meta} sessões de mobilidade`),
  tecnica: (d) => (d.meta === 1 ? 'Entender 1 movimento' : `Entender ${d.meta} movimentos`),
}

import { comCarga, ex, porTempo } from './base'
import { degrauPerto, ESCADAS, type Item, type Perfil } from './plano'

/** `rir` é quantas repetições a pessoa diz que ainda dava, quando ela anota o esforço. */
export type Serie = [reps: number, kg: number, rir?: number]
export interface Carga { kg: number; falhas: number }
export type Acao = 'comeca' | 'sobe' | 'mantem' | 'desce' | 'avanca' | 'recua'
export interface Resultado { acao: Acao; carga: Carga; item: Item }

/** Quanto subir: o menor passo comum de cada equipamento. */
export function passo(id: string): number {
  const e = ex(id)
  if (e.eq.includes('kettlebell')) return 4
  if (e.eq.includes('halter')) return 2
  return ['agacha', 'terra', 'dobradica', 'legpress', 'ponte'].includes(e.familia) ? 5 : 2.5
}
const meio = (kg: number) => Math.round(kg * 2) / 2

/** Decide a próxima sessão. Faixa dupla: primeiro repetições, depois carga ou variação. */
export function avaliar(item: Item, series: Serie[], antes: Carga | undefined, p: Perfil): Resultado {
  const falhas = antes?.falhas ?? 0
  const kg = series.length ? series[series.length - 1][1] : (antes?.kg ?? 0)
  const fica = (f: number): Resultado => ({ acao: 'mantem', carga: { kg, falhas: f }, item })
  if (!series.length) return fica(falhas)
  const topo = series.length >= item.s && series.every(([r, k]) => r >= item.hi && k >= kg)
  const abaixo = series.some(([r]) => r < item.lo)
  if (!topo && !abaixo) return fica(0)
  if (abaixo && falhas < 1) return fica(1)

  if (item.esc) {
    const { degraus } = ESCADAS[item.esc]
    const onde = degraus.findIndex((d) => d.ex === item.ex)
    const novo = onde < 0 ? null : degrauPerto(item.esc, onde + (topo ? 1 : -1), p, topo ? 1 : -1)
    if (novo) return { acao: topo ? 'avanca' : 'recua', carga: { kg: 0, falhas: 0 }, item: { ...item, ex: novo.ex, lo: novo.lo, hi: novo.hi } }
  }
  const e = ex(item.ex)
  if (comCarga(e) && kg > 0) {
    if (topo) return { acao: 'sobe', carga: { kg: kg + passo(item.ex), falhas: 0 }, item }
    return { acao: 'desce', carga: { kg: meio(kg * 0.9), falhas: 0 }, item }
  }
  // Sem carga nem degrau acima: a faixa sobe, até um teto em que mais repetições já não ajudam.
  const [soma, teto] = porTempo(e) ? [10, 90] : [2, 25]
  if (topo && item.hi + soma <= teto) return { acao: 'sobe', carga: { kg, falhas: 0 }, item: { ...item, lo: item.lo + soma, hi: item.hi + soma } }
  return fica(0)
}

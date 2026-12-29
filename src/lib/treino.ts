import type { Sessao } from '../estado'
import { umaRep } from './numeros'
import type { Dia, Item } from './plano'
import type { Serie } from './progresso'

/** Barra e anilhas que a pessoa tem: `pares` diz quantos pares de cada peso. */
export interface Ferro { barra: number; pares: Record<string, number> }
export const ANILHAS = [25, 20, 15, 10, 5, 2.5, 1.25]
export const FERRO: Ferro = { barra: 20, pares: { 25: 0, 20: 4, 15: 1, 10: 2, 5: 2, 2.5: 2, 1.25: 2 } }

/** Anilhas de cada lado, da maior para a menor. Sem o peso exato, fica no mais perto por baixo. */
export function montarBarra(alvo: number, f: Ferro): { lado: number[]; total: number } {
  const cabe = (alvo - f.barra) / 2
  // Para cada soma possível, a montagem com menos anilhas.
  let somas = new Map<number, number[]>([[0, []]])
  for (const p of ANILHAS) {
    const novas = new Map(somas)
    for (const [s, l] of somas) for (let n = 1; n <= (f.pares[p] ?? 0) && s + n * p <= cabe; n++) {
      const antes = novas.get(s + n * p)
      const nova = [...l, ...Array<number>(n).fill(p)]
      // No empate, a que começa pela anilha maior, como se monta na academia.
      if (!antes || antes.length > nova.length || (antes.length === nova.length && nova[0] > antes[0])) novas.set(s + n * p, nova)
    }
    somas = novas
  }
  const melhor = Math.max(...somas.keys())
  return { lado: somas.get(melhor)!, total: f.barra + melhor * 2 }
}

/** Séries leves antes da primeira de verdade. `base` é a barra vazia, ou 0 quando não há barra. */
export function rampa(kg: number, base: number): Serie[] {
  const perto = (n: number) => Math.round(n / 2.5) * 2.5
  const lista: Serie[] = []
  for (const [r, k] of [[10, base || perto(kg * 0.4)], [6, perto(kg * 0.6)], [3, perto(kg * 0.8)]]) if (k > (lista.at(-1)?.[1] ?? 0) && k < kg && k >= base) lista.push([r, k])
  return lista
}

/** Depois de uma série no exercício `i`: para onde ir e se há descanso. Nulo quando acabou. */
export function depois(itens: Item[], feitas: Serie[][], i: number, pulados: number[] = []): { i: number; descansa: boolean } | null {
  const falta = (k: number) => feitas[k].length < itens[k].s && !pulados.includes(k)
  let a = i, b = i
  while (a > 0 && itens[a - 1].sup) a--
  while (b < itens.length - 1 && itens[b].sup) b++
  // Na dupla, passa ao próximo sem descanso e só descansa no fim da volta.
  for (let k = i + 1; k <= b; k++) if (falta(k)) return { i: k, descansa: false }
  for (let k = a; k <= i; k++) if (falta(k)) return { i: k, descansa: true }
  for (let k = b + 1; k < itens.length; k++) if (falta(k)) return { i: k, descansa: true }
  // Na lista dá para começar pelo meio: o que ficou para trás ainda conta.
  for (let k = 0; k < a; k++) if (falta(k)) return { i: k, descansa: true }
  return null
}

export interface Marca { n: number; kg: number; rm: number; reps: number }
const soma = (m: Marca, [r, k]: Serie): Marca => ({ n: m.n + 1, kg: Math.max(m.kg, k), rm: Math.max(m.rm, umaRep(r, k)), reps: Math.max(m.reps, r) })
/** Melhores números de um exercício no histórico. */
export const marcas = (log: Sessao[], id: string): Marca => log.flatMap((s) => s.ex).filter((x) => x.id === id).flatMap((x) => x.s).reduce(soma, { n: 0, kg: 0, rm: 0, reps: 0 })

export type Recorde = 'carga' | 'forca' | 'reps'
/** Que recorde a série quebra. A primeira vez de um exercício não conta: não há o que superar. */
export function quebra(log: Sessao[], id: string, hoje: Serie[], s: Serie): Recorde | null {
  const antigas = marcas(log, id)
  if (!antigas.n) return null
  const m = hoje.reduce(soma, antigas)
  if (s[1] > 0) return s[1] > m.kg ? 'carga' : umaRep(s[0], s[1]) > m.rm + 0.01 ? 'forca' : null
  return !m.kg && s[0] > m.reps ? 'reps' : null
}
/** Recordes de um treino em relação ao que veio antes, o mais importante de cada exercício. */
export function recordesDe(antes: Sessao[], s: Sessao): { id: string; tipo: Recorde; s: Serie }[] {
  return s.ex.flatMap((x) => {
    const l = x.s.flatMap((y, k) => { const tipo = quebra(antes, x.id, x.s.slice(0, k), y); return tipo ? [{ id: x.id, tipo, s: y }] : [] })
    const carga = l.filter((r) => r.tipo === 'carga').at(-1)
    return carga ? [carga] : l.slice(-1)
  })
}

/** Um ponto por dia: força estimada quando há carga, repetições ou segundos quando não há. */
export function curva(log: Sessao[], id: string): { pesa: boolean; pontos: { d: string; v: number }[] } {
  const pesa = marcas(log, id).kg > 0
  const dias = new Map<string, number>()
  for (const s of log) for (const x of s.ex) if (x.id === id) for (const [r, k] of x.s) {
    const v = pesa ? Math.max(umaRep(r, k), k) : r
    if (v > 0) dias.set(s.d, Math.max(dias.get(s.d) ?? 0, Math.round(v * 10) / 10))
  }
  return { pesa, pontos: [...dias].map(([d, v]) => ({ d, v })).sort((a, b) => a.d.localeCompare(b.d)) }
}

/** Semana leve: metade das séries. A carga cai 10% na tela do treino. */
export const aliviar = (d: Dia): Dia => ({ ...d, itens: d.itens.map((i) => ({ ...i, s: Math.ceil(i.s / 2) })) })
export const cargaLeve = (kg: number) => Math.round(kg * 0.9 * 2) / 2

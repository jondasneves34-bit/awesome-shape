import { somar } from './sequencia'
import { diasEntre } from './numeros'

export interface Peso { d: string; kg: number }
export interface Meta { kg: number; de: number; d: string; feita?: string }

/** Ritmo que preserva músculo ao perder e evita gordura ao ganhar, em kg por semana. */
export const ritmo = (de: number, para: number) => Math.round(de * (para < de ? 0.005 : 0.0025) * 100) / 100
/** Quando a meta chega, saindo de `atual` no ritmo sugerido. */
export const chegada = (atual: Peso, meta: number) => somar(atual.d, Math.ceil((Math.abs(atual.kg - meta) / ritmo(atual.kg, meta)) * 7))
export const chegou = (m: Meta, kg: number) => (m.kg < m.de ? kg <= m.kg : kg >= m.kg)
export const anotar = (l: Peso[], novo: Peso) => [...l.filter((p) => p.d !== novo.d), novo].sort((a, b) => (a.d < b.d ? -1 : 1))
/** De 0 a 1: quanto do caminho já foi andado. */
export const andado = (m: Meta, kg: number) => Math.min(1, Math.max(0, (m.de - kg) / (m.de - m.kg)))
export { diasEntre }

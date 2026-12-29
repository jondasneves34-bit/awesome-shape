import type { Estado, Sessao } from '../estado'
import { maiorCorrida } from './desafios'
import type { Perfil } from './plano'
import { MAX_PRESILHAS } from './sequencia'

/** Junta o que dois aparelhos fizeram, comparando os dois com a última versão que tinham em comum. */

// Peso do corpo, meta, dores e saúde ficam no aparelho. O tema e o treino em andamento também.
const FORA = ['pesos', 'meta', 'ativa', 'tema', 'comparar', 'eu'] as const
type Copia = Omit<Estado, (typeof FORA)[number]>
const semSaude = (p: Perfil): Perfil => { const { conferir: _, ...r } = p; return { ...r, dores: [], restrito: false } }
/** O que vai para a conta. */
export function paraCopia(e: Estado): Copia {
  const c = { ...e } as Partial<Estado>
  for (const k of FORA) delete c[k]
  return { ...(c as Copia), perfil: e.perfil && semSaude(e.perfil) }
}

/** Texto igual para conteúdo igual, seja qual for a ordem das chaves. */
const canonico = (x: unknown): string => Array.isArray(x) ? `[${x.map(canonico).join()}]`
  : x && typeof x === 'object' ? `{${Object.entries(x).filter(([, v]) => v !== undefined).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => `${JSON.stringify(k)}:${canonico(v)}`).join()}}` : JSON.stringify(x) ?? 'null'
/** Marca curta de um conteúdo (cyrb53). */
export function marca(x: unknown): string {
  const t = canonico(x)
  let a = 0xdeadbeef, b = 0x41c6ce57
  for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677) }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909)
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909)
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36)
}

const LISTAS = ['log', 'meus', 'seguros', 'aulas'] as const
/** O plano anda junto com o perfil e com os planos guardados: misturar metades daria um plano que ninguém montou. */
const plano = (e: Copia) => ({ perfil: e.perfil && semSaude(e.perfil), plano: e.plano, prox: e.prox, trazido: e.trazido, inicio: e.inicio, guardados: e.guardados })
const SOLTOS = ['presilhas', 'desafios', 'quadros', 'ferro', 'esforco', 'leve', 'vista', 'avisos', 'recorde', 'voltas'] as const
const mapas = (e: Copia): Record<string, Record<string, unknown>> => ({ cargas: e.cargas, agenda: e.agenda, proprios: Object.fromEntries(e.proprios.map((p) => [p.id, p])), soltos: { plano: plano(e), ...Object.fromEntries(SOLTOS.map((k) => [k, e[k]])) } })

/** Marcas da última versão em comum. Guardar as marcas, e não uma segunda cópia, poupa o espaço do navegador. */
export interface Base { listas: Record<string, string[]>; mapas: Record<string, Record<string, string>> }
export const baseDe = (e: Copia): Base => ({
  listas: Object.fromEntries(LISTAS.map((k) => [k, (e[k] as unknown[]).map(marca)])),
  mapas: Object.fromEntries(Object.entries(mapas(e)).map(([k, m]) => [k, Object.fromEntries(Object.entries(m).map(([i, v]) => [i, marca(v)]))])),
})

const conta = (l: string[]) => { const m = new Map<string, number>(); for (const x of l) m.set(x, (m.get(x) ?? 0) + 1); return m }
/** Só um lado mudou: vale ele. Os dois mudaram: `disputa` decide. */
const tres = <T,>(l: T, r: T, b: T, disputa: () => T): T => (l === r || r === b ? l : l === b ? r : disputa())
/** Quem um lado acrescentou entra, quem um lado apagou sai. Serve também para itens repetidos. */
function juntarLista<T>(l: T[], r: T[], base: string[]): T[] {
  const ml = l.map(marca), mr = r.map(marca)
  const nl = conta(ml), nr = conta(mr), nb = conta(base)
  const quer = new Map([...new Set([...ml, ...mr])].map((k) => { const a = nl.get(k) ?? 0, b = nr.get(k) ?? 0; return [k, tres(a, b, nb.get(k) ?? 0, () => Math.max(a, b))] }))
  const saida: T[] = []
  for (const [lista, marcas] of [[l, ml], [r, mr]] as const) lista.forEach((x, i) => { const n = quer.get(marcas[i])!; if (n > 0) { quer.set(marcas[i], n - 1); saida.push(x) } })
  return saida
}
const ultimoDia = (log: Sessao[], id: string) => log.reduce((d, s) => (s.d > d && s.ex.some((x) => x.id === id) ? s.d : d), '')

/** `base` nula é o primeiro encontro deste aparelho com a conta. */
export function juntar(e: Estado, r: Copia, base: Base | null): Partial<Estado> {
  const b = base ?? { listas: {}, mapas: {} }
  const ml = mapas(e), mr = mapas(r)
  // No primeiro encontro vale o que está na conta. Depois, o aparelho em uso.
  const escolhe = (grupo: string, chave: string, disputa: () => 'l' | 'r' = () => (base ? 'l' : 'r')) => {
    const l = ml[grupo][chave], x = mr[grupo][chave]
    const kl = l === undefined ? '' : marca(l), kr = x === undefined ? '' : marca(x), kb = b.mapas[grupo]?.[chave] ?? ''
    return tres(kl, kr, kb, () => (!kl ? kr : !kr ? kl : disputa() === 'l' ? kl : kr)) === kl ? l : x
  }
  const juntarMapa = (g: string, disputa?: (k: string) => 'l' | 'r') => Object.fromEntries([...new Set([...Object.keys(mr[g]), ...Object.keys(ml[g])])].map((k) => [k, escolhe(g, k, disputa && (() => disputa(k)))] as const).filter(([, v]) => v !== undefined))

  const log = juntarLista(e.log, r.log, b.listas.log ?? []).map((s, i) => [s, i] as const).sort(([x, i], [y, j]) => x.d.localeCompare(y.d) || i - j).map(([s]) => s)
  let seguros = juntarLista(e.seguros, r.seguros, b.listas.seguros ?? []).filter((d, i, l) => l.indexOf(d) === i)
  let presilhas = escolhe('soltos', 'presilhas') as number
  // Um aparelho gastou presilha em um dia que a pessoa treinou no outro: devolve.
  const treinou = (x: Copia, d: string) => x.log.some((s) => s.d === d)
  const aToa = (de: Copia, outro: Copia) => de.seguros.filter((d) => !outro.seguros.includes(d) && !(b.listas.seguros ?? []).includes(marca(d)) && treinou(outro, d) && !treinou(de, d))
  const devolve = new Set([...aToa(e, r), ...aToa(r, e)])
  if (devolve.size) { seguros = seguros.filter((d) => !devolve.has(d)); presilhas = Math.min(MAX_PRESILHAS, presilhas + devolve.size) }

  // Quem acabou de responder que precisa de liberação médica não recebe de volta um plano de força.
  const doPlano = escolhe('soltos', 'plano', () => (base || e.perfil?.restrito || !r.perfil ? 'l' : 'r')) as ReturnType<typeof plano>
  const veio = doPlano === mr.soltos.plano && marca(doPlano) !== marca(ml.soltos.plano)
  // O plano que estava em uso aqui não some quando o da conta entra no lugar.
  const guarda = !base && veio && (e.log.length || e.trazido) ? e.plano : []
  const solto = <K extends (typeof SOLTOS)[number]>(k: K) => escolhe('soltos', k) as Estado[K]
  return {
    ...doPlano,
    // Dores e saúde não vieram da conta: ficam as daqui, ou o app pergunta.
    perfil: doPlano.perfil && { ...doPlano.perfil, dores: e.perfil?.dores ?? [], restrito: e.perfil?.restrito ?? false, ...((!e.perfil || e.perfil.conferir) && { conferir: true }) },
    log, seguros, presilhas,
    meus: [...juntarLista(e.meus, r.meus, b.listas.meus ?? []), ...guarda],
    aulas: juntarLista(e.aulas, r.aulas, b.listas.aulas ?? []),
    // Na disputa, vale a carga de quem fez o exercício por último.
    cargas: juntarMapa('cargas', (id) => { const x = ultimoDia(e.log, id), y = ultimoDia(r.log, id); return x === y ? (base ? 'l' : 'r') : x > y ? 'l' : 'r' }) as Estado['cargas'],
    agenda: juntarMapa('agenda') as Estado['agenda'],
    proprios: Object.values(juntarMapa('proprios')) as Estado['proprios'],
    desafios: solto('desafios'), quadros: solto('quadros'), ferro: solto('ferro'), esforco: solto('esforco'), leve: solto('leve'), vista: solto('vista') || e.vista, avisos: solto('avisos'),
    recorde: Math.max(e.recorde, r.recorde, maiorCorrida(log.map((s) => s.d), seguros)), voltas: Math.max(e.voltas, r.voltas),
  }
}

/** Datas são textos AAAA-MM-DD no fuso do aparelho. */
export const dataDe = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export function somar(data: string, n: number): string {
  const d = new Date(`${data}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}
export const diaSemana = (data: string) => new Date(`${data}T12:00:00Z`).getUTCDay()

export const MAX_PRESILHAS = 2
export interface Dias { feitos: string[]; seguros: string[]; presilhas: number }

/** Dias feitos em sequência até hoje, do mais antigo ao mais novo. Dia segurado por presilha não soma nem quebra. */
export function corrente({ feitos, seguros }: Pick<Dias, 'feitos' | 'seguros'>, hoje: string): string[] {
  const f = new Set(feitos)
  const s = new Set(seguros)
  const lista: string[] = []
  let d = f.has(hoje) ? hoje : somar(hoje, -1)
  while (f.has(d) || s.has(d)) {
    if (f.has(d)) lista.unshift(d)
    d = somar(d, -1)
  }
  return lista
}

/** Ao abrir o app: usa presilhas nos dias perdidos. Só gasta se elas bastarem para salvar a sequência. */
export function acertar(e: Dias, hoje: string): { dias: Dias; usadas: number; quebrou: boolean } {
  const vividos = [...e.feitos, ...e.seguros].filter((d) => d < hoje).sort()
  const ultimo = vividos[vividos.length - 1]
  if (!ultimo) return { dias: e, usadas: 0, quebrou: false }
  const perdidos: string[] = []
  for (let d = somar(ultimo, 1); d < hoje && perdidos.length <= MAX_PRESILHAS; d = somar(d, 1)) perdidos.push(d)
  if (!perdidos.length) return { dias: e, usadas: 0, quebrou: false }
  if (perdidos.length > e.presilhas) return { dias: e, usadas: 0, quebrou: true }
  return { dias: { ...e, seguros: [...e.seguros, ...perdidos], presilhas: e.presilhas - perdidos.length }, usadas: perdidos.length, quebrou: false }
}

export interface Premio { sequencia: number; fechouBarra: boolean; voltou: boolean; presilhas: number; primeiraDoDia: boolean }
/** Marca o dia. A cada 7 dias fecha uma barra e ganha uma presilha; voltar depois de quebrar também dá uma. */
export function marcar(e: Dias, hoje: string): { dias: Dias; premio: Premio } {
  const jaFeito = e.feitos.includes(hoje)
  const feitos = jaFeito ? e.feitos : [...e.feitos, hoje]
  const sequencia = corrente({ feitos, seguros: e.seguros }, hoje).length
  const fechouBarra = !jaFeito && sequencia % 7 === 0
  const voltou = !jaFeito && sequencia === 1 && e.feitos.length > 0
  const presilhas = Math.min(MAX_PRESILHAS, e.presilhas + (fechouBarra || voltou ? 1 : 0))
  return { dias: { ...e, feitos, presilhas }, premio: { sequencia, fechouBarra, voltou, presilhas, primeiraDoDia: !jaFeito } }
}

/** Barras de sete dias fechadas na vida toda, somando todas as sequências. */
export function barrasFechadas(feitos: string[], seguros: string[]): number {
  const f = new Set(feitos)
  let barras = 0
  let seguidos = 0
  let antes = ''
  for (const d of [...new Set([...feitos, ...seguros])].sort()) {
    if (antes && somar(antes, 1) !== d) seguidos = 0
    if (f.has(d) && ++seguidos % 7 === 0) barras++
    antes = d
  }
  return barras
}

/** Dias da barra atual: os da semana de sete que ainda não fechou, ou a que fechou hoje. */
export function barraAtual(dias: string[], hoje: string): string[] {
  const resto = dias.length % 7
  if (resto === 0 && dias.length && dias[dias.length - 1] === hoje) return dias.slice(-7)
  return resto ? dias.slice(-resto) : []
}

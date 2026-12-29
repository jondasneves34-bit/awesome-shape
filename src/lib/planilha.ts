import type { Sessao } from '../estado'
import { receber } from './amigos'
import { comCarga, ex, porTempo, semAcento, todos, type Exercicio } from './base'
import type { Cor, Dia } from './plano'
import type { Serie } from './progresso'

/** Lê CSV com vírgula, ponto e vírgula ou tabulação, com aspas e quebras de linha dentro do campo. */
export function lerCsv(texto: string): string[][] {
  const t = texto.replace(/^\uFEFF/, '')
  const cabeca = t.split('\n', 1)[0]
  const sep = [',', ';', '\t'].sort((a, b) => cabeca.split(b).length - cabeca.split(a).length)[0]
  const linhas: string[][] = []
  let linha: string[] = [], campo = '', aspas = false
  const fecha = () => { linha.push(campo); campo = ''; if (linha.some((c) => c.trim())) linhas.push(linha); linha = [] }
  for (let i = 0; i < t.length; i++) {
    const c = t[i]
    if (aspas) { if (c !== '"') campo += c; else if (t[i + 1] === '"') { campo += '"'; i++ } else aspas = false }
    else if (c === '"') aspas = true
    else if (c === sep) { linha.push(campo); campo = '' }
    else if (c === '\n') fecha()
    else if (c !== '\r') campo += c
  }
  fecha()
  return linhas
}

const MESES = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const MESES_PT = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
/** Dia e minuto do dia. Aceita "2026-01-31 17:30" e "31 Jan 2026, 17:30". */
export function quando(s: string): { d: string; min: number | null } | null {
  const iso = /^(\d{4})-(\d\d)-(\d\d)/.exec(s.trim())
  const nome = /^(\d{1,2}) (?:de )?([a-zç]{3})[a-zç.]* (?:de )?(\d{4})/i.exec(s.trim())
  const n = nome ? [MESES, MESES_PT].map((l) => l.indexOf(nome[2].toLowerCase())).find((x) => x >= 0) : undefined
  const d = iso ? iso[0] : nome && n !== undefined ? `${nome[3]}-${String(n + 1).padStart(2, '0')}-${nome[1].padStart(2, '0')}` : null
  if (!d || Number.isNaN(Date.parse(d)) || new Date(`${d}T12:00Z`).toISOString().slice(0, 10) !== d) return null
  const h = /(\d{1,2}):(\d\d)/.exec(s)
  return { d, min: h ? +h[1] * 60 + +h[2] : null }
}
const segundos = (s: string) => (s.includes(':') ? s.split(':').reduce((t, x) => t * 60 + (Number(x) || 0), 0) : numero(s))
const numero = (s = '') => Number(s.trim().replace(',', '.')) || 0
const duracao = (s = '') => { const h = /(\d+) ?h/.exec(s), m = /(\d+) ?m/.exec(s); return h || m ? +(h?.[1] ?? 0) * 60 + +(m?.[1] ?? 0) : 0 }

interface Feita { ex: string; reps: number; peso: number; lb: boolean | null; seg: number; rir?: number }
export interface Lido { treinos: { d: string; nome: string; min: number; series: Feita[] }[]; nomes: string[]; semUnidade: boolean; perdidas: number }
/** Entende os arquivos do Strong, do Hevy e do FitNotes pelos nomes das colunas. Nulo quando não é nenhum deles. */
export function lerTreinos(texto: string): Lido | null {
  const [cabeca, ...linhas] = lerCsv(texto)
  if (!cabeca) return null
  const nomes = cabeca.map((c) => c.trim().toLowerCase().replace(/[\s_]+/g, ' '))
  const col = (r: RegExp) => nomes.findIndex((n) => r.test(n))
  const c = {
    data: col(/^(date|start time)$/), fim: col(/^end time$/), treino: col(/^(workout name|title)$/), ex: col(/^(exercise|exercise name|exercise title)$/), peso: col(/^weight( ?\(?(kgs?|lbs?)\)?)?$/),
    unidade: col(/^weight unit$/), reps: col(/^reps$/), seg: col(/^(seconds|duration seconds|time)$/), rpe: col(/^rpe$/), tipo: col(/^(set type|set order)$/), dura: col(/^(duration|workout duration)$/),
  }
  if (c.data < 0 || c.ex < 0 || c.reps < 0) return null
  const lbNoTitulo = /lb/.test(nomes[c.peso] ?? '') ? true : /kg/.test(nomes[c.peso] ?? '') ? false : null
  const treinos = new Map<string, Lido['treinos'][number]>()
  let perdidas = 0
  for (const l of linhas) {
    const q = quando(l[c.data] ?? '')
    const nome = l[c.ex]?.trim()
    const reps = Math.round(numero(l[c.reps])), seg = Math.round(segundos(l[c.seg] ?? ''))
    // Aquecimento e linhas de descanso não são séries de trabalho.
    if (/^(warm.?up|w|rest timer|note)$/i.test(l[c.tipo]?.trim() ?? '')) continue
    if (!q || !nome || !(reps > 0 || seg > 0) || reps > 999) { perdidas++; continue }
    const titulo = l[c.treino]?.trim().slice(0, 40) || 'Treino importado'
    const chave = `${l[c.data]}|${titulo}`
    const fim = quando(l[c.fim] ?? '')
    const min = fim && fim.min !== null && q.min !== null ? (fim.min - q.min + 1440) % 1440 : duracao(l[c.dura])
    const t = treinos.get(chave) ?? { d: q.d, nome: titulo, min, series: [] }
    const un = l[c.unidade]?.trim().toLowerCase()
    const rpe = numero(l[c.rpe])
    t.series.push({ ex: nome, reps, seg, peso: Math.max(0, numero(l[c.peso])), lb: un ? un.startsWith('lb') : lbNoTitulo, ...(rpe >= 1 && rpe <= 10 && { rir: Math.max(0, Math.round(10 - rpe)) }) })
    treinos.set(chave, t)
  }
  const lista = [...treinos.values()]
  return lista.length ? { treinos: lista, nomes: [...new Set(lista.flatMap((t) => t.series.map((s) => s.ex)))], semUnidade: lista.some((t) => t.series.some((s) => s.peso > 0 && s.lb === null)), perdidas } : null
}

const palavras = (s: string) => new Set(semAcento(s).replace(/[^a-z0-9]+/g, ' ').trim().split(' ').map((p) => (p.length > 3 && !p.endsWith('ss') ? p.replace(/s$/, '') : p)))
/** O exercício do app com o nome mais parecido, em português ou inglês. Nulo quando a semelhança é fraca. */
export function parecido(nome: string): string | null {
  const a = palavras(nome)
  let melhor = 0, id: string | null = null
  const nota = (e: Exercicio) => Math.max(...[e.n, e.en, ...(e.a ?? [])].map((n) => { const b = palavras(n); let comum = 0; for (const p of a) if (b.has(p)) comum++; return comum / (a.size + b.size - comum) }))
  for (const e of todos()) { const x = nota(e); if (x > melhor) { melhor = x; id = e.id } }
  return melhor >= 0.6 ? id : null
}

const LADO: [Cor, string[]][] = [['vermelha', ['Chest', 'Front Delts', 'Side Delts', 'Triceps']], ['azul', ['Lats', 'Upper Back', 'Traps', 'Rear Delts', 'Biceps', 'Forearms']], ['amarela', ['Quads', 'Glutes', 'Hamstrings', 'Adductors', 'Abductors', 'Calves']]]
/** Cor da anilha pelo que o treino mais trabalhou. */
export const corDe = (ids: string[]): Cor => LADO.find(([, ms]) => ids.length > 0 && ids.filter((i) => ms.includes(ex(i).m[0][0])).length / ids.length >= 0.6)?.[0] ?? 'verde'

/** Monta as sessões com as escolhas da pessoa. Nome sem exercício fica de fora. */
export function converter(l: Lido, mapa: Record<string, string | null>, lb: boolean): Sessao[] {
  return l.treinos.flatMap((t) => {
    const por = new Map<string, Serie[]>()
    for (const s of t.series) {
      const id = mapa[s.ex]
      if (!id) continue
      const e = ex(id)
      const n = porTempo(e) ? s.seg : s.reps
      if (n <= 0) continue
      const kg = comCarga(e) ? Math.round(s.peso * ((s.lb ?? lb) ? 0.45359237 : 1) * 10) / 10 : 0
      por.set(id, [...(por.get(id) ?? []), s.rir === undefined ? [n, kg] : [n, kg, s.rir]])
    }
    const lista = [...por].map(([id, s]) => ({ id, s }))
    return lista.length ? [{ d: t.d, tipo: 'livre' as const, nome: t.nome, cor: corDe(lista.map((x) => x.id)), min: Math.min(300, t.min || lista.reduce((n, x) => n + x.s.length * 3, 0)), ex: lista }] : []
  })
}

/** Planilha para Excel em português: ponto e vírgula, vírgula decimal. */
export function planilha(log: Sessao[]): string {
  // Um texto que começa com sinal viraria fórmula na planilha.
  const campo = (x: string | number | undefined) => { const t = typeof x === 'number' ? String(x).replace('.', ',') : (x ?? '').replace(/^[=+\-@\t]/, "'$&"); return /[;"\n]/.test(t) ? `"${t.replaceAll('"', '""')}"` : t }
  const linhas = log.flatMap((s) => s.ex.flatMap((x) => x.s.map(([n, k, rir], i) => { const e = ex(x.id); const t = s.tipo === 'mobilidade' || porTempo(e); return [s.d, s.nome, s.min, e.n, i + 1, t ? undefined : n, t ? n : undefined, k || undefined, rir] })))
  return '\uFEFF' + [['Data', 'Treino', 'Minutos', 'Exercício', 'Série', 'Repetições', 'Segundos', 'Quilos', 'Repetições que sobravam'], ...linhas].map((l) => l.map(campo).join(';')).join('\r\n')
}

export const empacotar = (dias: Dia[]) => JSON.stringify({ tipo: 'awesome-shape-treinos', v: 1, dias: dias.map((d) => ({ ...d, itens: d.itens.filter((i) => !ex(i.ex).meu) })).filter((d) => d.itens.length) })
/** Treinos de um arquivo de outra pessoa. Nulo quando o arquivo não serve. */
export function desempacotar(texto: string): Dia[] | null {
  try {
    const o = JSON.parse(texto)
    if (o?.tipo !== 'awesome-shape-treinos' || !Array.isArray(o.dias)) return null
    const cores = ['vermelha', 'azul', 'amarela', 'verde']
    const dias = o.dias.slice(0, 14).map((d: Dia) => receber({ nome: d?.nome || 'Treino', cor: cores.includes(d?.cor) ? d.cor : 'verde', itens: d?.itens })).filter(Boolean)
    return dias.length ? dias : null
  } catch { return null }
}

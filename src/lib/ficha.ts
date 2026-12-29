import type { Folha } from './arquivos'
import { comCarga, ex, porTempo, semAcento, todos, type Exercicio } from './base'
import { corDe } from './planilha'
import { OPCOES, prescrever, type Dia, type Item, type Perfil, type Quando } from './plano'
import { dataDe, diaSemana, somar } from './sequencia'

/** Uma linha da ficha. Campo nulo: a ficha não disse, e o app completa. */
export interface Linha { nome: string; s: number | null; lo: number | null; hi: number | null; /** O número é de segundos. */ tempo: boolean; kg: number | null; r: number | null; sup?: boolean }
export interface DiaLido { nome: string; linhas: Linha[]; quando?: Quando }
/** `inicio` é a segunda-feira da semana 1, quando a ficha traz datas. */
export interface Ficha { dias: DiaLido[]; inicio?: string }

const numero = (s: string) => Number(s.replace(',', '.'))
const TREINO = /^(?:(?:treino|dia|ficha|day|workout|divis[aã]o|s[eé]rie)\b\s*[:\-–—]?\s*\S?|[A-G]\s*$|[A-G]\s*[-–—:)]\s*\p{L})/iu
const SEMANA = /(?<!\p{L})(?:(?:semanas?|sem\.?|week)\s*n?[ºo°]?\s*(\d{1,2}(?:\s*(?:e|a|à|até|,|\/|-)\s*\d{1,2})*)|(\d{1,2})\s*[ªaº°]?\s*semana)(?![\p{L}\d])/iu
const DIAS_SEMANA = /(?<!\p{L})(?:(dom(?:ingo)?|sunday)|(seg(?:unda)?|monday|2\s*[ªa])|(ter(?:[cç]a)?|tuesday|3\s*[ªa])|(qua(?:rta)?|wednesday|4\s*[ªa])|(qui(?:nta)?|thursday|5\s*[ªa])|(sex(?:ta)?|friday|6\s*[ªa])|(s[aá]b(?:ado)?|saturday))s?\.?(?:[\s-]*feiras?)?(?![\p{L}\d])/giu
const DATA = /(?<![\d/])(\d{1,2})\s*[/.]\s*(\d{1,2})(?:\s*[/.]\s*(\d{4}|\d{2}))?(?![\d/])/
const NOMES = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']
const FOLGA = /^\W*(descanso|off|folga|livre|rest|repouso|-+)\W*$/i

interface Titulo { semanas: number[]; dias: number[]; data: string | null; numero: number | null; resto: string; comeca: boolean }
/** Semana, dia da semana e data escritos num título, e o que sobra dele. */
export function lerQuando(texto: string, hoje = dataDe()): Titulo {
  let t = texto.replace(/\s+/g, ' ').trim()
  const cheio = t.length
  let inicio = cheio
  const marca = (m: RegExpExecArray | null) => { if (m) { inicio = Math.min(inicio, m.index); t = `${t.slice(0, m.index)}\u0001${' '.repeat(m[0].length - 1)}${t.slice(m.index + m[0].length)}` } return m }
  const w = marca(SEMANA.exec(t))
  const semanas = w ? faixaDe(w[1] ?? w[2]) : []
  const achados = [...t.matchAll(DIAS_SEMANA)]
  let dias = achados.map((m) => m.slice(1).findIndex(Boolean))
  if (dias.length === 2 && /^\s*(a|à|até|ate)\s*$/i.test(t.slice(achados[0].index + achados[0][0].length, achados[1].index))) dias = Array.from({ length: ((dias[1] - dias[0] + 7) % 7) + 1 }, (_, k) => (dias[0] + k) % 7)
  for (const m of achados) marca(m)
  const d = marca(DATA.exec(t))
  let data: string | null = null
  if (d) {
    const ano = Number(hoje.slice(0, 4))
    const monta = (a: number) => { const x = `${a}-${d[2].padStart(2, '0')}-${d[1].padStart(2, '0')}`; return !Number.isNaN(Date.parse(x)) && new Date(`${x}T12:00Z`).toISOString().slice(0, 10) === x ? x : null }
    const perto = (x: string) => Math.abs(Date.parse(x) - Date.parse(hoje))
    // Sem ano: vale o que casa com o dia da semana escrito; depois, o mais perto de hoje.
    const op = (d[3] ? [Number(d[3]) + (d[3].length === 2 ? 2000 : 0)] : [ano, ano + 1, ano - 1]).map(monta).filter((x) => x !== null)
    data = op.sort((a, b) => (dias.length === 1 ? Number(diaSemana(b) === dias[0]) - Number(diaSemana(a) === dias[0]) : 0) || perto(a) - perto(b))[0] ?? null
  }
  const n = /^\s*dia\s*(\d{1,2})(?![\d/])/i.exec(t)
  const resto = t.replace(/[\s\-–—:;,.|/()]*\u0001(?:[\s\-–—:;,.|/()]*(?:(?:e|a|à|até)(?=\s))?\s*\u0001)*[\s\-–—:;,.|/()]*/giu, ' - ').replace(/^[\s\-–—:;,.|/()]+|[\s\-–—:;,.|/(]+$/g, '').replace(/^(treino|dia|ficha)( de| da| -)?$/i, '').replace(/\s+/g, ' ').trim()
  return { semanas, dias: [...new Set(dias)], data, numero: n ? Number(n[1]) : null, resto, comeca: inicio < 2 && inicio < cheio }
}
function faixaDe(t: string): number[] {
  const n = [...t.matchAll(/\d+/g)].map((m) => Number(m[0])).filter((x) => x > 0 && x <= 12)
  return n.length === 2 && /\d\s*(a|à|até|-)\s*\d/i.test(t) && n[1] > n[0] ? Array.from({ length: n[1] - n[0] + 1 }, (_, k) => n[0] + k) : n
}
const eTitulo = (texto: string, q = lerQuando(texto)) => (TREINO.test(texto) || q.comeca) && !temDose(lerLinha(q.resto))
const REPS = String.raw`(\d{1,3}(?:\s*(?:a|à|até|ate|-|–|—|\/|,|e)\s*\d{1,3})*|m[aá]x\w*|falha|amrap)\s*(repeti[cç][oõ]es|repeti[cç][aã]o|reps?\b\.?|min(?:utos?)?\b|segundos?|seg\b|s\b|"|''|”|')?`
const DOSES = [
  new RegExp(String.raw`(\d{1,2})\s*(?:s[eé]ries?\s*)?(?:x|×|\*|s[eé]ries?\s*(?:de|com|x)?)\s*(?:de\s*)?${REPS}`, 'iu'),
  new RegExp(String.raw`s[eé]ries?\s*[:=]?\s*(\d{1,2})\b[^\d]{0,24}?${REPS}`, 'iu'),
]
const MINUTOS = /(\d{1,3})\s*(min(?:utos?)?\b|segundos?|seg\b|s\b|"|”)/iu
const KG = /(?:(?:com|carga|peso)\s*[:=]?\s*)?(\d{1,3}(?:[.,]\d{1,2})?)\s*(kgs?|k9|quilos?|kilos?|lbs?|libras?)\b(?:\s*(?:cada(?: lado| um)?|total))?/iu
const DESCANSO = /(?:desc(?:anso|\.)?|intervalo|int\.|pausa|rec(?:upera[cç][aã]o)?\.?|rest)\s*(?:de|:|=|-)?\s*(\d{1,3})(?:\s*(?:a|-|–)\s*\d{1,3})?\s*(min(?:utos?)?\b|m\b|segundos?|seg\b|s\b|"|”|')?/iu
const SOLTO = new RegExp(String.raw`^(.*\p{L}[^\d]*?)\s+([1-9])\s+${REPS}(?:\s+(\d{1,3}(?:[.,]\d+)?)(?!\d))?\s*$`, 'iu')

const tempoDe = (n: number, un = '') => (/^(min|m$)/i.test(un) ? n * 60 : n)
function reps(texto: string, un = ''): Pick<Linha, 'lo' | 'hi' | 'tempo'> {
  const n = [...texto.matchAll(/\d+/g)].map((m) => Number(m[0])).filter((x) => x > 0)
  if (!n.length) return { lo: null, hi: null, tempo: false }
  const minutos = /^min/i.test(un), tempo = minutos || /^(s|"|''|”|')/i.test(un)
  const v = n.map((x) => (minutos ? x * 60 : x))
  return { lo: Math.min(...v), hi: Math.max(...v), tempo }
}
const limpa = (s: string) => s.replace(/^[\s•·●▪*>✅➡️\-–—]+/u, '').replace(/^\(?(?:\d{1,2}\s*[).ºª°:\-–]|[A-G]\d{0,2}\s*[).:]|\d{1,2}\s+(?=\p{L}{3}))\s*/u, '').replace(/\(\s*\)/g, '').replace(/[\s\-–—:;,.|=/+(@]+$/u, '').replace(/\s+/g, ' ').trim()
const temNome = (s: string) => (s.match(/\p{L}/gu)?.length ?? 0) >= 3
const vazia = (nome: string): Linha => ({ nome, s: null, lo: null, hi: null, tempo: false, kg: null, r: null })
const temDose = (l: Linha) => l.s !== null || l.hi !== null

/** Entende uma linha de texto, como "1) Supino reto 4x8-10 60kg desc. 90s". */
export function lerLinha(texto: string): Linha {
  let t = texto.replace(/\s+/g, ' ').trim()
  const l = vazia('')
  const tira = (r: RegExp) => { const m = r.exec(t); if (m) t = `${t.slice(0, m.index)} ${t.slice(m.index + m[0].length)}`; return m }
  const d = tira(DESCANSO)
  if (d) { const n = Number(d[1]); l.r = d[2] === "'" ? n * 60 : tempoDe(n, d[2] ?? (n <= 5 ? 'min' : '')) }
  const k = tira(KG)
  if (k) l.kg = Math.round(numero(k[1]) * (/^l/i.test(k[2]) ? 0.45359237 : 1) * 2) / 2
  let m: RegExpExecArray | null = null
  for (const r of DOSES) if ((m = tira(r))) break
  if (m) { l.s = Number(m[1]); Object.assign(l, reps(m[2], m[3])) } else {
    const b = SOLTO.exec(limpa(t).replace(/\s+/g, ' ')) ?? SOLTO.exec(t.trim())
    if (b) { t = b[1]; l.s = Number(b[2]); Object.assign(l, reps(b[3], b[4])); if (b[5] && l.kg === null) l.kg = numero(b[5]) } else {
      const c = tira(MINUTOS)
      if (c) { l.s = 1; Object.assign(l, reps(c[1], c[2])) }
    }
  }
  // "4x10 (60s)": depois das repetições, o tempo que sobra é o descanso.
  if (l.hi !== null && l.r === null) { const r = tira(/[([]?\s*(\d{1,3})\s*(min\b|seg\w*|s\b|"|”)\s*[)\]]?\s*$/iu); if (r) l.r = tempoDe(Number(r[1]), r[2]) }
  l.nome = limpa(t.replace(/\s+/g, ' '))
  if (!temNome(l.nome)) l.nome = ''
  return l
}

type Coluna = 'sem' | 'dia' | 'treino' | 'ex' | 's' | 'reps' | 'kg' | 'r'
type Colunas = Partial<Record<Coluna, number>>
const COLUNAS: [Coluna, RegExp][] = [['ex', /^(exerc|movimento|aparelho|exercise|nome$)/], ['s', /^(series?|sets?|ser\.?|s)$|^n.? de series/], ['reps', /^(rep|tempo|execu)/], ['kg', /^(carga|peso|kg|load|weight)/], ['r', /^(desc|interv|pausa|rest|recup)/], ['sem', /^(semanas?|sem\.?|week)$/], ['dia', /^(dias?|data|day|date|dia da semana)$/], ['treino', /^(treino|ficha|divis\S*|workout|grupo.*)$/]]
/** Quais colunas a linha nomeia. Nulo quando ela não é um cabeçalho. */
function cabecalho(l: string[]): Colunas | null {
  const c: Colunas = {}
  l.forEach((t, i) => { const nome = semAcento(t).replace(/\s+/g, ' ').trim(); const achou = COLUNAS.find(([, r]) => r.test(nome)); if (achou && c[achou[0]] === undefined) c[achou[0]] = i })
  // "Séries x repetições" numa coluna só.
  l.forEach((t, i) => { if (/s[eé]r.*rep/i.test(t)) { c.reps = i; delete c.s } })
  if (c.reps === undefined && c.s === undefined) return null
  if (c.ex === undefined) {
    const usadas = Object.values(c)
    const i = l.findIndex((t, k) => !!t && !usadas.includes(k))
    if (i >= 0 && i < Math.min(c.s ?? 99, c.reps ?? 99)) c.ex = i
    else if (c.treino !== undefined) { c.ex = c.treino; delete c.treino } else return null
  }
  return c
}

/** O Excel troca "8-12" por uma data. O dia e o mês devolvem os dois números. */
const semData = (t: string) => { if (!/^\d{5}(\.0+)?$/.test(t) || +t < 36526 || +t > 60000) return t; const d = new Date(Date.UTC(1899, 11, 30) + +t * 864e5); return [d.getUTCDate(), d.getUTCMonth() + 1].sort((a, b) => a - b).join('-') }
const diaDoExcel = (t: string) => (/^\d{5}(\.\d+)?$/.test(t) && +t > 36526 && +t < 60000 ? new Date(Date.UTC(1899, 11, 30) + Math.floor(+t) * 864e5).toISOString().slice(0, 10).split('-').reverse().join('/') : t)
function daTabela(l: string[], c: Colunas): Linha {
  const cel = (k: Coluna) => (c[k] === undefined ? '' : (l[c[k]!] ?? '').trim())
  const x = lerLinha(cel('ex'))
  const rep = semData(cel('reps'))
  const junto = lerLinha(rep)
  if (junto.s !== null && junto.hi !== null && /[x×*]|s[eé]r/i.test(rep)) Object.assign(x, { s: junto.s, lo: junto.lo, hi: junto.hi, tempo: junto.tempo })
  else if (/\d/.test(rep)) Object.assign(x, reps(rep, /(min|seg|s\b|"|”|')/i.exec(rep.replace(/rep\w*/gi, ''))?.[0]))
  const s = /\d+/.exec(cel('s'))
  if (s) { x.s = Number(s[0]); const par = lerLinha(cel('s')); if (par.hi !== null && x.hi === null) Object.assign(x, { lo: par.lo, hi: par.hi, tempo: par.tempo }) }
  // Na foto, 70 pode sair como "TO".
  const kg = /\d+(?:[.,]\d+)?/.exec(cel('kg').replace(/^[\dTOIlSB]{2,3}(?=\s*kg)/, (x) => x.replace(/[TOIlSB]/g, (c) => ({ T: '7', O: '0', I: '1', l: '1', S: '5', B: '8' })[c]!)))
  if (kg) x.kg = Math.round(numero(kg[0]) * (/lb|libra/i.test(cel('kg')) ? 0.45359237 : 1) * 2) / 2
  const r = /(\d+)(?:[:h](\d\d))?\s*(\p{L}+|['"”])?/u.exec(cel('r'))
  // Na foto, o "s" de segundos costuma sair como 5.
  if (r && !r[2] && !r[3] && /5$/.test(r[1]) && (+r[1] > 300 || [305, 455, 605, 905].includes(+r[1]))) x.r = Math.floor(+r[1] / 10)
  else if (r) x.r = r[2] ? Number(r[1]) * 60 + Number(r[2]) : r[3] === "'" || (!r[3] && Number(r[1]) <= 5) ? Number(r[1]) * 60 : tempoDe(Number(r[1]), r[3])
  return x
}

const soDia = (c: string) => { const q = lerQuando(c); return q.dias.length === 1 && !q.resto && !q.semanas.length }
/** Tabelas com um dia por coluna. Devolve o mesmo conteúdo em folhas de um dia só. */
function separar(f: Folha): Folha[] {
  const onde = f.linhas.findIndex((l) => { const c = l.filter(Boolean); return c.filter((x) => eTitulo(x) && !/\n/.test(x)).length > 1 && c.every((x, k) => eTitulo(x) || (k === 0 && /^\W*sem/i.test(x))) })
  if (onde < 0) return [f]
  const cab = f.linhas[onde], cols = cab.flatMap((c, i) => (c && eTitulo(c) ? [i] : []))
  const antes = { ...f, linhas: f.linhas.slice(0, onde) }
  // Grade: cada linha é uma semana e cada célula é o dia inteiro, com os exercícios dentro ou só o nome do treino.
  if (cols.every((c) => soDia(cab[c]))) {
    const semanas: string[][] = []
    let k = onde + 1
    for (; k < f.linhas.length; k++) {
      const cel = cols.map((c) => (f.linhas[k][c] ?? '').trim()).filter(Boolean)
      if (cel.length && cel.every((c) => /^\d{1,2}$/.test(c))) continue
      if (!cel.length || !cel.every((c) => /\n/.test(c) || FOLGA.test(c) || /^\d{1,2}$/.test(c) || (TREINO.test(c) && !temDose(lerLinha(c))))) break
      semanas.push(f.linhas[k])
    }
    if (semanas.length) return [antes, ...semanas.flatMap((l, n) => {
      const escrita = cols[0] > 0 ? lerQuando(l.slice(0, cols[0]).join(' ')).semanas : []
      const semana = escrita.length ? `Semana ${escrita.join(', ')} ` : semanas.length > 1 ? `Semana ${n + 1} ` : ''
      return cols.map((c) => { const x = (l[c] ?? '').split('\n').map((y) => y.trim()).filter((y) => y && !/^\d{1,2}$/.test(y)); return { nome: f.nome, linhas: x.length === 1 ? [[`${semana}${cab[c]}: ${x[0]}`]] : [[`${semana}${cab[c]}`], ...x.map((y) => [y])] } })
    }), { ...f, linhas: f.linhas.slice(k) }]
  }
  return [antes, ...cols.map((de, k) => ({ nome: f.nome, linhas: f.linhas.slice(onde).map((l) => l.slice(de, cols[k + 1])) }))]
}

interface Bruto extends DiaLido { semanas: number[]; dias: number[]; data: string | null; numero: number | null }
/** Transforma o que foi lido do arquivo em dias de treino, com o dia da semana e a semana de cada um quando a ficha diz. */
export function interpretar(folhas: Folha[], preferidos: number[] = [1, 3, 5], hoje = dataDe()): Ficha {
  const dias: Bruto[] = []
  const uteis = folhas.filter((f) => f.linhas.length)
  for (const aba of uteis) {
    const qa = uteis.length > 1 && !/^(planilha|plan|sheet|folha|p[aá]gina)\s*\d*$/i.test(aba.nome) ? lerQuando(aba.nome, hoje) : null
    for (const f of separar(aba)) {
      let semanas = qa?.semanas ?? []
      const vazio = (): Bruto => ({ nome: '', linhas: [], semanas, dias: [], data: null, numero: null })
      let dia: Bruto = { ...vazio(), nome: qa?.resto ?? '', dias: qa?.dias ?? [] }
      dias.push(dia)
      const novo = (texto: string) => {
        const q = lerQuando(texto, hoje)
        if (q.semanas.length) semanas = q.semanas
        // Título logo abaixo de outro completa o primeiro: "Segunda" e depois "Treino A".
        const completa = !dia.linhas.length && !(q.dias.length && dia.dias.length) && !(q.data && dia.data) && !q.semanas.length && !(dia.nome && dia.dias.length && q.resto)
        if (!completa) dias.push(dia = vazio())
        if (q.semanas.length) dia.semanas = semanas
        if (q.resto) dia.nome = q.resto
        if (q.dias.length) dia.dias = q.dias
        dia.data = q.data ?? dia.data
        dia.numero = q.numero ?? dia.numero
      }
      let col: Colunas | null = null, marcado = ''
      let espera: string | null = null
      const solta = () => { if (espera && palpite(espera).nota >= 0.75) dia.linhas.push(vazia(espera)); espera = null }
      const poe = (l: Linha) => {
        const partes = l.nome.split(/\s+\+\s+/).filter(temNome)
        // "Supino + crucifixo": os dois em dupla.
        if (partes.length === 2 && partes.every((p) => palpite(p).nota >= 0.5)) dia.linhas.push({ ...l, nome: partes[0], sup: true }, { ...l, nome: partes[1], kg: null })
        else dia.linhas.push(l)
      }
      const linhaSolta = (texto: string) => {
        const x = lerLinha(texto)
        if (temDose(x) && x.nome) { solta(); poe(x) }
        else if (temDose(x) && espera) { poe({ ...x, nome: espera }); espera = null }
        else if (x.nome && !temDose(x)) { solta(); espera = x.nome }
      }
      for (const l of f.linhas) {
        const cheias = l.filter(Boolean)
        if (!cheias.length) continue
        const c = cheias.length > 1 ? cabecalho(l) : null
        if (c) { solta(); col = c; const t = l[c.ex!]; if (t && eTitulo(t)) novo(t); continue }
        const texto = cheias.join('  ')
        if (cheias.length === 1 || !col) {
          if (eTitulo(texto)) { solta(); novo(texto); continue }
          // "Segunda: Supino 4x10, Crucifixo 3x12" numa linha só.
          const m = /^([^:]{3,40}?)\s*:\s*(.+)$/.exec(texto)
          if (m && lerQuando(m[1], hoje).comeca && !lerQuando(m[1], hoje).resto && eTitulo(m[1])) { solta(); novo(m[1]); for (const x of m[2].split(/\s*[;,]\s*(?=\p{L})/u)) linhaSolta(x); continue }
        }
        if (col) {
          const titulo = (['sem', 'dia', 'treino'] as const).flatMap((k) => { const v = col![k] === undefined ? '' : (l[col![k]!] ?? '').trim(); return v ? [k === 'sem' && /^\d+$/.test(v) ? `Semana ${v}` : k === 'dia' ? diaDoExcel(v) : v] : [] }).join(' - ')
          if (titulo && titulo !== marcado) { solta(); marcado = titulo; novo(/^\d{1,2}$/.test(titulo) ? `Dia ${titulo}` : titulo) }
          const x = daTabela(l, col)
          if (x.nome && (temDose(x) || palpite(x.nome).nota >= 0.75)) { solta(); poe(x); continue }
          if (titulo && !x.nome) continue
        }
        linhaSolta(texto)
      }
      solta()
    }
  }
  return noCalendario(dias, preferidos, hoje)
}

const segunda = (d: string) => somar(d, -((diaSemana(d) + 6) % 7))
function noCalendario(brutos: Bruto[], preferidos: number[], hoje: string): Ficha {
  const chave = (s: string) => semAcento(s).replace(/[^a-z0-9]+/g, ' ').trim()
  const cheios = brutos.filter((d) => d.linhas.length).slice(0, 60)
  const datas = brutos.flatMap((d) => (d.data ? [d.data] : [])).sort()
  const base = datas.length ? segunda(datas[0]) : null
  const maior = Math.max(0, ...brutos.map((d) => d.numero ?? 0))
  const vagas = (d: Bruto): Quando => {
    if (d.data && base) return [[Math.round((Date.parse(segunda(d.data)) - Date.parse(base)) / 6048e5) + 1, diaSemana(d.data)]]
    const semanas = d.semanas.length ? d.semanas : [0]
    if (d.dias.length) return semanas.flatMap((s) => d.dias.map((x): [number, number] => [s, x]))
    // "Dia 1" a "Dia 30": conta a partir de uma segunda-feira.
    if (d.numero && maior >= 6) return maior > 7 ? [[Math.floor((d.numero - 1) / 7) + 1, d.numero % 7]] : semanas.map((s): [number, number] => [s, d.numero! % 7])
    return []
  }
  const quando = new Map(cheios.map((d) => [d, vagas(d)]))
  // "Segunda: Treino A" aponta para o treino A, descrito em outro lugar da ficha.
  for (const d of brutos) {
    if (d.linhas.length || !d.nome || FOLGA.test(d.nome)) continue
    const alvo = cheios.find((x) => chave(x.nome) === chave(d.nome)) ?? cheios.find((x) => chave(x.nome).startsWith(`${chave(d.nome)} `) || chave(x.nome) === `treino ${chave(d.nome)}`)
    if (alvo) quando.get(alvo)!.push(...vagas(d))
  }
  const fixo = [...quando.values()].some((q) => q.length) || cheios.some((d) => d.semanas.length)
  const saida: (DiaLido & { semanas: number[] })[] = []
  cheios.forEach((d, i) => {
    let q = quando.get(d)!.filter(([a, b], k, l) => l.findIndex(([x, y]) => x === a && y === b) === k)
    const nome = d.nome || (d.dias.length ? d.dias.map((x) => NOMES[x]).join(' e ') : d.data ? NOMES[diaSemana(d.data)] : cheios.length > 1 ? `Treino ${i < 26 ? String.fromCharCode(65 + i) : i + 1}` : 'Treino importado')
    // Dois treinos no mesmo dia viram um só.
    const junto = q.length === 1 ? saida.find((x) => x.quando?.some(([a, b]) => a === q[0][0] && b === q[0][1])) : undefined
    if (junto) { junto.linhas = [...junto.linhas, ...d.linhas].slice(0, 20); if (d.nome && junto.nome !== d.nome) junto.nome = `${junto.nome}, ${d.nome}`.slice(0, 40); return }
    saida.push({ nome: nome.slice(0, 40), linhas: d.linhas.slice(0, 20), semanas: d.semanas, ...(fixo && { quando: q }) })
  })
  if (saida.some((d) => d.quando && !d.quando.length)) encaixar(saida, preferidos)
  // Datas que já passaram valem pelo dia da semana, a partir desta semana.
  const inicio = base && base >= segunda(hoje) ? base : undefined
  return { dias: saida.map(({ semanas: _, ...d }) => d), ...(inicio && { inicio }) }
}
/** Dá um dia da semana livre a cada treino que ficou sem, começando pelos dias em que a pessoa treina. */
export function encaixar(dias: { quando?: Quando; semanas?: number[] }[], preferidos: number[]) {
  const ordem = [...new Set([...[...preferidos].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)), 1, 2, 3, 4, 5, 6, 0])]
  for (const d of dias) if (!d.quando?.length) d.quando = (d.semanas?.length ? d.semanas : [0]).flatMap((s): Quando => {
    const livre = ordem.find((x) => !dias.some((o) => o.quando?.some(([a, b]) => b === x && (a === s || !a || !s))))
    return livre === undefined ? [] : [[s, livre]]
  })
}

const VAZIAS = new Set(['na', 'no', 'com', 'de', 'do', 'da', 'dos', 'das', 'o', 'a', 'em', 'e', 'c', 'p', 'para', 'ao', 'por', 'the', 'aparelho'])
const CURTAS: Record<string, string> = { maq: 'maquina', hbl: 'barra', hbc: 'barra', hbm: 'barra', hbw: 'barra w', halt: 'halter', hlt: 'halter', hdb: 'halter', abd: 'abdominal', unil: 'unilateral', pux: 'puxada', desenv: 'desenvolvimento', elev: 'elevacao', ext: 'extensao', triceps: 'triceps', ag: 'agachamento', agach: 'agachamento', cross: 'polia', crossover: 'polia crossover', cabo: 'polia', pulley: 'polia', pulldown: 'puxada', incl: 'inclinado', dumbbell: 'halter', sup: 'supino', panturrilhas: 'panturrilha' }
const fichas = (s: string) => new Set(semAcento(s).replace(/[^a-z0-9]+/g, ' ').trim().split(' ').flatMap((p) => (CURTAS[p] ?? p).split(' ')).map((p) => (p.length > 3 && !p.endsWith('ss') ? p.replace(/(?<=er)es$|s$/, '') : p)).filter((p) => p && !VAZIAS.has(p)))
/** Nomes de academia que apontam para um exercício certo. Conferidos à mão. */
const DIRETO: [RegExp, string][] = [
  [/^supino$/, 'barbell-bench-press'],
  [/^crucifixo$/, 'dumbbell-chest-fly'],
  [/^cross ?over/, 'cable-pec-fly'],
  [/^leg ?press$/, 'machine-leg-press'],
  [/^agachamento( livre)?$/, 'barbell-squat'],
  [/^hack( machine)?$/, 'machine-hack-squat'],
  [/^agachamento sumo$/, 'dumbbell-sumo-squat'],
  [/^afundo$/, 'dumbbell-reverse-lunge'],
  [/^afundo (com )?halter/, 'dumbbell-reverse-lunge'],
  [/^passadas?$/, 'dumbbell-walking-lunges'],
  [/^avanco$/, 'dumbbell-alternating-forward-lunge'],
  [/^flexora$/, 'seated-leg-curl'],
  [/^flexora em pe/, 'cable-single-leg-laying-leg-curl'],
  [/^stiff$/, 'barbell-stiff-leg-deadlifts'],
  [/^(levantamento )?terra$|^deadlift$/, 'barbell-deadlift'],
  [/^elevacao pelvica$/, 'barbell-hip-thrust'],
  [/^(panturrilha|gemeos)$|^gemeos em pe/, 'standing-calf-raise-machine'],
  [/^(panturrilha|gemeos) (sentad|banco)/, 'machine-seated-calf-raise'],
  [/^(panturrilha|gemeos) (no )?leg/, 'calf-press'],
  [/^(puxada|puxador|pulley|pulldown)( (pela |na )?(frente|frontal|alta|costas|aberta))?$/, 'lat-pulldown'],
  [/^(puxada|puxador|pulley) (com )?(supinad|invertid)/, 'lat-pulldown'],
  [/^(puxada|puxador|pulley) (com )?(o )?triangulo/, 'neutral-grip-lat-pulldown'],
  [/^remada curvada$/, 'barbell-bent-over-row-overhand'],
  [/^remada cavalinho$/, 'machine-plate-loaded-t-bar-row'],
  [/^(remada unilateral|serrote|remada serrote)$/, 'dumbbell-single-arm-row'],
  [/^remada( na)? maquina$/, 'machine-neutral-row'],
  [/^pullover$/, 'dumbbell-pullover'],
  [/^face ?pull$/, 'cable-rope-face-pulls'],
  [/^crucifixo (inverso|invertido)$/, 'reverse-pec-deck'],
  [/^desenvolvimento( de ombros?)?$|^desenv.? (com )?halter/, 'dumbbell-seated-overhead-press'],
  [/^desenvolvimento (com )?halter(es)?$/, 'dumbbell-seated-overhead-press'],
  [/^desenvolvimento militar$/, 'barbell-overhead-press'],
  [/^encolhimento( de ombros?)?$/, 'dumbbell-shrug'],
  [/^rosca alternada( com halter(es)?)?$/, 'dumbbell-standing-single-arm-curl'],
  [/^rosca martelo$/, 'dumbbell-hammer-curl'],
  [/^rosca scott$/, 'dumbbell-preacher-curl'],
  [/^rosca concentrada$/, 'dumbbell-concentration-curl'],
  [/^triceps testa$/, 'ez-bar-skullcrusher'],
  [/^triceps frances$/, 'dumbbell-seated-overhead-tricep-extension'],
  [/^triceps coice$/, 'dumbbell-tricep-kickback'],
  [/^prancha( abdominal| frontal| isometrica)?$/, 'front-plank-on-elbows'],
  [/^abdominal remador$/, 'sit-up'],
  [/^abdominal (reto|curto|solo)$/, 'crunches'],
  [/^elevacao de pernas$/, 'lying-straight-leg-raise'],
  [/^abdominal na polia$/, 'kneeling-cable-crunch'],
  [/^(esteira|corrida (na )?esteira)$/, 'treadmill-run'],
  [/^caminhada( na)?( esteira)?$/, 'incline-treadmill-walk'],
  [/^(bicicleta|bike)( ergometrica)?$/, 'upright-stationary-bike'],
  [/^escada$/, 'stair-climber'],
  [/^gluteos? (4|quatro) apoios$/, 'quadruped-bent-knee-hip-extension'],
  [/^gluteos? (no cabo|na polia|cabo|polia)$/, 'cable-kickback'],
  [/^squat$/, 'barbell-squat'],
  [/^bulgaro$/, 'dumbbell-bulgarian-split-squat'],
]
const COMUNS = new Set(Object.values(OPCOES).flat())
let indice: { de: Exercicio[]; l: [Exercicio, Set<string>[]][] } | null = null
function lista() {
  const de = todos()
  if (!indice || indice.de.length !== de.length || indice.de.at(-1)?.id !== de.at(-1)?.id) indice = { de, l: de.map((e) => [e, [e.n, e.en, ...(e.a ?? [])].map(fichas)]) }
  return indice.l
}
const guardados = new Map<string, { id: string | null; nota: number }>()
/** O exercício do app mais parecido com o nome da ficha, e quanto dá para confiar. */
export function palpite(nome: string): { id: string | null; nota: number } {
  const t = semAcento(nome).replace(/\s+/g, ' ').trim()
  const direto = DIRETO.find(([r]) => r.test(t))
  if (direto) return { id: direto[1], nota: 1 }
  const meus = todos().filter((e) => e.meu).length
  const chave = `${meus}|${t}`
  const tem = guardados.get(chave)
  if (tem) return tem
  const a = fichas(nome)
  let melhor = 0, id: string | null = null
  if (a.size) for (const [e, nomes] of lista()) {
    if (e.p === 'Mobility' && a.size < 2) continue
    for (const b of nomes) {
      let comum = 0
      for (const p of a) if (b.has(p)) comum++
      if (!comum) continue
      // Sobra no nome da ficha pesa mais que sobra no nome do app. No empate, vence o mais usado.
      const nota = comum / (comum + (a.size - comum) + (b.size - comum) * 0.8) + (COMUNS.has(e.id) ? 0.02 : 0)
      if (nota > melhor) { melhor = nota; id = e.id }
    }
  }
  const r = melhor >= 0.34 ? { id, nota: Math.min(1, melhor) } : { id: null, nota: 0 }
  guardados.set(chave, r)
  return r
}

const entre = (n: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round(n)))
/** Junta o que a ficha diz com o que o app usaria no lugar do que falta. */
export function itemDe(l: Linha, id: string, p: Perfil): Item {
  const e = ex(id)
  const base = prescrever(e, p, e.m.length > 2)
  const tempo = porTempo(e)
  // Repetição em exercício de tempo, ou o contrário, não se aproveita.
  const serve = l.hi !== null && (tempo ? l.tempo || l.hi >= 10 : !l.tempo)
  const hi = serve ? entre(l.hi!, 1, tempo ? 3600 : 100) : base.hi
  return { ...base, s: l.s === null ? base.s : entre(l.s, 1, 8), hi, lo: serve ? Math.min(hi, entre(l.lo ?? l.hi!, 1, 3600)) : base.lo, r: l.r === null ? base.r : entre(l.r, 0, 300), ...(l.sup && { sup: true }) }
}
/** Treinos prontos para guardar. `par` diz o exercício de cada linha; nulo fica de fora. */
export function montarFicha(f: Ficha, par: (dia: number, linha: number) => string | null, p: Perfil): { dias: Dia[]; cargas: Record<string, number> } {
  const cargas: Record<string, number> = {}
  const dias = f.dias.flatMap((d, i) => {
    const vistos = new Set<string>()
    const itens = d.linhas.flatMap((l, k) => {
      const id = par(i, k)
      if (!id || vistos.has(id)) return []
      vistos.add(id)
      if (l.kg && comCarga(ex(id))) cargas[id] ??= entre(l.kg * 2, 1, 1200) / 2
      return [itemDe(l, id, p)]
    })
    return itens.length ? [{ nome: d.nome, cor: corDe(itens.map((x) => x.ex)), itens, ...(d.quando?.length && { quando: d.quando }) }] : []
  })
  return { dias, cargas }
}

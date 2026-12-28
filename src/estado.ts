import { useLayoutEffect, useState } from 'preact/hooks'
import { ex, existe, porTempo, type Dor } from './lib/base'
import { criarMes, TEXTO, type Mes } from './lib/desafios'
import type { Meta, Peso } from './lib/peso'
import { avaliar, type Acao, type Carga, type Serie } from './lib/progresso'
import { acertar, corrente, dataDe, marcar, type Premio } from './lib/sequencia'
import { gerar, type Cor, type Dia, type Item, type Perfil } from './lib/plano'

export type Tipo = 'treino' | 'rapido' | 'mobilidade' | 'livre'
export interface Sessao { d: string; tipo: Tipo; nome: string; cor: Cor; min: number; ex: { id: string; s: Serie[]; /** Segundos gastos no exercício. */ t?: number }[] }
/** De onde veio o treino em andamento, para gravar a progressão no lugar certo. */
export type Origem = { lista: 'plano' | 'meus'; i: number } | null
export interface Ativa { tipo: Tipo; dia: Dia; origem: Origem; i: number; feitas: Serie[][]; aquece: string[]; descansoAte: number; /** Último toque que marcou tempo. */ marca: number; /** Segundos do aquecimento e de cada exercício. */ antes: number; gasto: number[]; pausada?: number }
export interface Estado {
  v: 1
  perfil: Perfil | null
  plano: Dia[]
  prox: number
  meus: Dia[]
  cargas: Record<string, Carga>
  log: Sessao[]
  seguros: string[]
  presilhas: number
  recorde: number
  voltas: number
  aulas: string[]
  ativa: Ativa | null
  /** Treinos marcados para um dia específico. */
  agenda: Record<string, Dia>
  pesos: Peso[]
  meta: Meta | null
  desafios: Mes | null
  /** Quadros visíveis na Estatística. */
  quadros: string[]
  tema: Tema
}
export type Tema = 'auto' | 'claro' | 'escuro'
export const QUADROS = ['fogo', 'emblemas', 'desafios', 'atividade', 'musculos', 'tempo']
const VAZIO: Estado = { v: 1, perfil: null, plano: [], prox: 0, meus: [], cargas: {}, log: [], seguros: [], presilhas: 0, recorde: 0, voltas: 0, aulas: [], ativa: null, agenda: {}, pesos: [], meta: null, desafios: null, quadros: QUADROS, tema: 'auto' }
const CHAVE = 'awesome-shape'

const DATA = /^\d{4}-\d\d-\d\d$/
/** Aceita só um backup com a forma certa. Devolve nulo quando algo não confere. */
export function validar(x: unknown): Estado | null {
  const o = x as Estado
  if (!o || typeof o !== 'object' || o.v !== 1) return null
  const listas = [o.plano, o.meus, o.log, o.seguros, o.aulas]
  if (!listas.every(Array.isArray) || typeof o.cargas !== 'object' || !o.cargas) return null
  if (![o.prox, o.presilhas, o.recorde, o.voltas].every((n) => Number.isFinite(n) && n >= 0)) return null
  if (o.agenda && (typeof o.agenda !== 'object' || Object.keys(o.agenda).some((d) => !DATA.test(d)))) return null
  if (o.pesos && !(Array.isArray(o.pesos) && o.pesos.every((p) => DATA.test(p?.d) && p.kg > 0))) return null
  if (o.meta && ![o.meta.kg, o.meta.de].every((n) => n > 0)) return null
  if (o.desafios && !(DATA.test(`${o.desafios.mes}-01`) && Array.isArray(o.desafios.lista) && o.desafios.lista.every((d) => d.id in TEXTO && d.meta > 0))) return null
  if (o.quadros && !Array.isArray(o.quadros)) return null
  if (o.tema && !['auto', 'claro', 'escuro'].includes(o.tema)) return null
  const dias = [...o.plano, ...o.meus, ...Object.values(o.agenda ?? {}), ...(o.ativa ? [o.ativa.dia] : [])]
  if (!dias.every((d) => typeof d?.nome === 'string' && Array.isArray(d.itens) && d.itens.every((i) => existe(i.ex) && [i.s, i.lo, i.hi, i.r].every(Number.isFinite)))) return null
  if (!o.log.every((s) => DATA.test(s?.d) && Array.isArray(s.ex) && s.ex.every((e) => existe(e.id) && Array.isArray(e.s)))) return null
  if (o.perfil && !(Array.isArray(o.perfil.dias) && Array.isArray(o.perfil.equip) && Array.isArray(o.perfil.dores))) return null
  const ativa = o.ativa && { ...o.ativa, marca: o.ativa.marca ?? Date.now(), antes: o.ativa.antes ?? 0, gasto: o.ativa.gasto ?? o.ativa.dia.itens.map(() => 0) }
  return { ...VAZIO, ...o, ativa }
}

function ler(): Estado {
  const texto = localStorage.getItem(CHAVE)
  if (!texto) return VAZIO
  try {
    const e = validar(JSON.parse(texto))
    if (e) return e
  } catch { /* cai na cópia abaixo */ }
  // Nunca apaga dados que não entendeu: guarda ao lado antes de começar do zero.
  localStorage.setItem(`${CHAVE}-ilegivel`, texto)
  return VAZIO
}

let atual = ler()
const ouvintes = new Set<() => void>()
export const estado = () => atual
export function mudar(f: (e: Estado) => Partial<Estado>) {
  atual = { ...atual, ...f(atual) }
  try {
    localStorage.setItem(CHAVE, JSON.stringify(atual))
  } catch {
    alert('O aparelho está sem espaço e o último registro não foi salvo. Faça um backup em Ajustes.')
  }
  ouvintes.forEach((o) => o())
}
export function useEstado(): Estado {
  const [, repinta] = useState(0)
  useLayoutEffect(() => {
    const o = () => repinta((n) => n + 1)
    ouvintes.add(o)
    return () => void ouvintes.delete(o)
  }, [])
  return atual
}

export const feitos = (e: Estado) => [...new Set(e.log.map((s) => s.d))]
export const sequencia = (e: Estado, hoje = dataDe()) => corrente({ feitos: feitos(e), seguros: e.seguros }, hoje)

/** Roda ao abrir e ao voltar para o app: usa presilhas nos dias perdidos. */
export function abrirDia(): number {
  const e = atual
  const r = acertar({ feitos: feitos(e), seguros: e.seguros, presilhas: e.presilhas }, dataDe())
  if (r.usadas) mudar(() => ({ seguros: r.dias.seguros, presilhas: r.dias.presilhas }))
  renovarDesafios()
  return r.usadas
}

/** Mês novo, desafios novos, feitos com o que a pessoa conseguiu no mês anterior. */
function renovarDesafios() {
  const hoje = dataDe()
  if (atual.perfil && atual.desafios?.mes !== hoje.slice(0, 7)) mudar((e) => ({ desafios: criarMes(e, hoje) }))
}

export function criarPlano(perfil: Perfil) {
  void navigator.storage?.persist?.()
  mudar(() => ({ perfil, plano: gerar(perfil), prox: 0, ativa: null, desafios: null }))
  renovarDesafios()
}

export function comecar(dia: Dia, tipo: Tipo, origem: Origem, aquece: string[] = []) {
  mudar(() => ({ ativa: { tipo, dia, origem, marca: Date.now(), antes: 0, gasto: dia.itens.map(() => 0), i: 0, feitas: dia.itens.map(() => []), aquece, descansoAte: 0 } }))
}
export const mudarAtiva = (f: (a: Ativa) => Partial<Ativa>) => mudar((e) => (e.ativa ? { ativa: { ...e.ativa, ...f(e.ativa) } } : {}))

/** Segundos desde o último toque. Acima de 10 minutos a pessoa parou, e isso não é treino; exercício longo soma o próprio tempo. */
export const desde = (a: Ativa) => {
  const i = a.dia.itens[a.i]
  return Math.max(0, Math.min(600 + (i && porTempo(ex(i.ex)) ? i.hi : 0), Math.round(((a.pausada ?? Date.now()) - a.marca) / 1000)))
}
export const treinado = (a: Ativa) => a.antes + a.gasto.reduce((t, x) => t + x, 0)
/** Fecha o tempo do exercício atual e recomeça a contar. */
export const contar = (a: Ativa) => ({ gasto: a.gasto.map((t, k) => (k === a.i ? t + desde(a) : t)), marca: Date.now() })
export const pausar = () => mudarAtiva(() => ({ pausada: Date.now() }))
/** Desconta do cronômetro o tempo em que o treino ficou pausado. */
export const retomar = () => { if (atual.ativa?.pausada) mudarAtiva((a) => { const fora = Date.now() - a.pausada!; return { marca: a.marca + fora, pausada: undefined } }) }

export interface Mudanca { ex: string; acao: Acao; kg: number; novo: Item }
export interface Fim { sessao: Sessao; premio: Premio; mudancas: Mudanca[]; novas: string[] }

/** Encerra o treino: grava, calcula a próxima carga e marca o dia. Nulo se nenhuma série foi feita. */
export function concluir(): Fim | null {
  const e = atual
  const a = e.ativa
  if (!a) return null
  if (!a.feitas.some((s) => s.length)) {
    mudar(() => ({ ativa: null }))
    return null
  }
  const hoje = dataDe()
  const sessao: Sessao = {
    d: hoje, tipo: a.tipo, nome: a.dia.nome, cor: a.dia.cor, min: Math.max(1, Math.round(treinado(a) / 60)),
    ex: a.dia.itens.map((i, k) => ({ id: i.ex, s: a.feitas[k], t: a.gasto[k] })).filter((x) => x.s.length),
  }
  const cargas = { ...e.cargas }
  const mudancas: Mudanca[] = []
  const listas = { plano: e.plano, meus: e.meus }
  if (a.tipo !== 'mobilidade' && e.perfil) {
    a.dia.itens.forEach((i, k) => {
      if (!a.feitas[k].length) return
      // O treino rápido tem menos séries que o plano; a progressão usa sempre a meta do plano.
      const daOrigem = a.origem && listas[a.origem.lista][a.origem.i]?.itens.find((o) => o.ex === i.ex)
      const r = avaliar(daOrigem ?? i, a.feitas[k], cargas[i.ex], e.perfil!)
      cargas[i.ex] = r.acao === 'avanca' || r.acao === 'recua' ? { kg: 0, falhas: 0 } : r.carga
      if (r.acao !== 'mantem') mudancas.push({ ex: i.ex, acao: r.acao, kg: r.carga.kg, novo: r.item })
      if (r.item.ex !== i.ex || r.item.hi !== (daOrigem ?? i).hi) {
        // A nova variação vale para o plano inteiro, não só para este dia.
        for (const l of ['plano', 'meus'] as const) {
          listas[l] = listas[l].map((d) => (d.itens.some((o) => o.ex === r.item.ex && r.item.ex !== i.ex) ? d : { ...d, itens: d.itens.map((o) => (o.ex === i.ex ? { ...r.item, s: o.s } : o)) }))
        }
      }
    })
  }
  const log = [...e.log, sessao]
  const treinos = log.filter((s) => s.tipo !== 'mobilidade').length
  if (e.perfil?.nivel === 1 && treinos === 12) {
    listas.plano = listas.plano.map((d) => ({ ...d, itens: d.itens.map((i, k) => (k < 3 && i.s === 2 ? { ...i, s: 3 } : i)) }))
  }
  const { dias, premio } = marcar({ feitos: feitos(e), seguros: e.seguros, presilhas: e.presilhas }, hoje)
  const doPlano = a.origem?.lista === 'plano'
  const { [hoje]: marcado, ...agenda } = e.agenda
  mudar(() => ({
    log, cargas, ...listas, ativa: null, agenda: marcado && marcado.nome === a.dia.nome ? agenda : e.agenda, presilhas: dias.presilhas, recorde: Math.max(e.recorde, premio.sequencia),
    voltas: e.voltas + (premio.voltou ? 1 : 0), prox: doPlano && e.plano.length ? (a.origem!.i + 1) % e.plano.length : e.prox,
  }))
  return { sessao, premio, mudancas, novas: EMBLEMAS.filter((c) => c.dias > e.recorde && c.dias <= atual.recorde).map((c) => c.nome) }
}

/** Tira do plano o que incomoda a região e põe algo que não incomoda. */
export function registrarDor(dor: Dor) {
  mudar((e) => {
    if (!e.perfil || e.perfil.dores.includes(dor)) return {}
    const perfil = { ...e.perfil, dores: [...e.perfil.dores, dor] }
    return { perfil, plano: gerar(perfil) }
  })
}

/** Emblemas por dias em sequência: o ferro esquenta, vai à forja, ganha têmpera e vira lenda. */
export const EMBLEMAS = [
  { dias: 25, nome: 'Ferro Quente', desc: 'O hábito pegou fogo' },
  { dias: 50, nome: 'Forja Acesa', desc: 'Você se molda todo dia' },
  { dias: 100, nome: 'Aço Temperado', desc: 'Já não quebra fácil' },
  { dias: 365, nome: 'Lenda da Forja', desc: 'Um ano sem deixar apagar' },
]

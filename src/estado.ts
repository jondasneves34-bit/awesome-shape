import { useLayoutEffect, useState } from 'preact/hooks'
import { semana, semanaLeve } from './lib/agenda'
import { comCarga, EQUIPAMENTOS, ex, existe, MUSCULOS, porTempo, registrar, type Dor, type Proprio } from './lib/base'
import { criarMes, maiorCorrida, TEXTO, type Mes } from './lib/desafios'
import type { Meta, Peso } from './lib/peso'
import { avaliar, type Acao, type Carga, type Serie } from './lib/progresso'
import { acertar, corrente, dataDe, marcar, type Premio } from './lib/sequencia'
import { aliviar, FERRO, type Ferro } from './lib/treino'
import { TODOS_AVISOS, type Avisos } from './lib/avisos'
import { gerar, type Cor, type Dia, type Item, type Modo, type Perfil } from './lib/plano'

export type Tipo = 'treino' | 'rapido' | 'mobilidade' | 'livre'
export interface Sessao { d: string; tipo: Tipo; nome: string; cor: Cor; min: number; ex: { id: string; s: Serie[]; /** Segundos gastos no exercício. */ t?: number }[]; /** Feito em semana leve: não mexe na progressão. */ leve?: boolean }
/** De onde veio o treino em andamento, para gravar a progressão no lugar certo. */
export type Origem = { lista: 'plano' | 'meus'; i: number } | null
export interface Ativa { tipo: Tipo; dia: Dia; origem: Origem; i: number; feitas: Serie[][]; aquece: string[]; descansoAte: number; /** Último toque que marcou tempo. */ marca: number; /** Segundos do aquecimento e de cada exercício. */ antes: number; gasto: number[]; pausada?: number; leve?: boolean; /** Exercícios que a pessoa pulou. */ pulados?: number[] }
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
  ferro: Ferro
  /** Pergunta quantas repetições sobravam em cada série. */
  esforco: boolean
  leve: { cada: number; de: string } | null
  proprios: Proprio[]
  /** Mostra os números do treino aos amigos. Só liga com um sim da pessoa. */
  comparar: boolean
  /** O plano veio de fora (ficha importada ou modelo). Refazer o plano não pode apagar. */
  trazido: boolean
  /** Plano de cada modalidade que não está em uso, com a evolução dele. */
  guardados: Partial<Record<Modo, Guardado>>
  /** Segunda-feira da semana 1, para plano com calendário. */
  inicio: string
  eu: Eu
  /** Um exercício por vez ou a lista inteira. Vazio até a pessoa escolher, no primeiro treino. */
  vista: Vista
  /** Que notificações a pessoa quer. */
  avisos: Avisos
}
export type Vista = '' | 'um' | 'lista'
/** Nome e aparência da pessoa. `visual` nulo segue o corpo escolhido; `foto` vale mais que ele. */
export interface Eu { nome: string; visual: number | null; foto: string }
export interface Guardado { plano: Dia[]; prox: number; equip: string[]; trazido: boolean; dias: number[]; inicio: string }
export type Tema = 'auto' | 'claro' | 'escuro'
export const QUADROS = ['fogo', 'emblemas', 'desafios', 'atividade', 'musculos', 'tempo']
const VAZIO: Estado = { v: 1, perfil: null, plano: [], prox: 0, meus: [], cargas: {}, log: [], seguros: [], presilhas: 0, recorde: 0, voltas: 0, aulas: [], ativa: null, agenda: {}, pesos: [], meta: null, desafios: null, quadros: QUADROS, tema: 'auto', ferro: FERRO, esforco: false, leve: null, proprios: [], comparar: false, trazido: false, guardados: {}, inicio: '', eu: { nome: '', visual: null, foto: '' }, vista: '', avisos: TODOS_AVISOS }
const CHAVE = 'awesome-shape'

export const FOTO = /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/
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
  if (o.ferro && !(o.ferro.barra >= 0 && o.ferro.pares && typeof o.ferro.pares === 'object' && Object.values(o.ferro.pares).every((n) => Number.isInteger(n) && n >= 0 && n <= 10))) return null
  if (o.leve && !(Number.isInteger(o.leve.cada) && o.leve.cada > 1 && DATA.test(o.leve.de))) return null
  if (o.proprios && !(Array.isArray(o.proprios) && o.proprios.every((p) => /^meu-/.test(p?.id) && typeof p.n === 'string' && p.m in MUSCULOS && Array.isArray(p.eq) && ['carga', 'corpo', 'tempo'].includes(p.medida)))) return null
  const guardados = Object.values(o.guardados ?? {})
  if (!guardados.every((g) => Array.isArray(g?.plano) && Array.isArray(g.equip) && Array.isArray(g.dias) && Number.isInteger(g.prox) && g.prox >= 0)) return null
  if (o.vista && !['um', 'lista'].includes(o.vista)) return null
  if (o.avisos && (typeof o.avisos !== 'object' || Object.values(o.avisos).some((x) => typeof x !== 'boolean'))) return null
  if (o.inicio && !DATA.test(o.inicio)) return null
  if (o.eu && !(typeof o.eu.nome === 'string' && (o.eu.visual === null || (Number.isInteger(o.eu.visual) && o.eu.visual >= 0 && o.eu.visual < 12)) && (o.eu.foto === '' || FOTO.test(o.eu.foto)))) return null
  const seus = new Set((o.proprios ?? []).map((p) => p.id))
  const tem = (id: string) => (/^meu-/.test(id) ? seus.has(id) : existe(id))
  const dias = [...o.plano, ...o.meus, ...Object.values(o.agenda ?? {}), ...guardados.flatMap((g) => g.plano), ...(o.ativa ? [o.ativa.dia] : [])]
  if (!dias.every((d) => typeof d?.nome === 'string' && (!d.quando || (Array.isArray(d.quando) && d.quando.every((q) => Array.isArray(q) && Number.isInteger(q[0]) && q[0] >= 0 && q[0] <= 60 && q[1] >= 0 && q[1] <= 6))) && Array.isArray(d.itens) && d.itens.every((i) => tem(i.ex) && [i.s, i.lo, i.hi, i.r].every(Number.isFinite)))) return null
  if (!o.log.every((s) => DATA.test(s?.d) && Array.isArray(s.ex) && s.ex.every((e) => tem(e.id) && Array.isArray(e.s)))) return null
  if (o.perfil && !(Array.isArray(o.perfil.dias) && Array.isArray(o.perfil.equip) && Array.isArray(o.perfil.dores))) return null
  const ativa = o.ativa && { ...o.ativa, marca: o.ativa.marca ?? Date.now(), antes: o.ativa.antes ?? 0, gasto: o.ativa.gasto ?? o.ativa.dia.itens.map(() => 0) }
  return { ...VAZIO, ...o, ativa, avisos: { ...TODOS_AVISOS, ...o.avisos } }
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
registrar(atual.proprios)
const ouvintes = new Set<() => void>()
export const estado = () => atual
export function mudar(f: (e: Estado) => Partial<Estado>) {
  const antes = atual.proprios
  atual = { ...atual, ...f(atual) }
  if (atual.proprios !== antes) registrar(atual.proprios)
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
  mudar((e) => ({ perfil, plano: gerar(perfil), prox: 0, ativa: null, desafios: null, ...resgatar(e) }))
  renovarDesafios()
}
/** Antes de refazer tudo, põe em Montados por você os planos que a pessoa trouxe de fora. */
const resgatar = (e: Estado): Partial<Estado> => ({ meus: [...e.meus, ...[...(e.trazido ? [e.plano] : []), ...Object.values(e.guardados).filter((g) => g.trazido).map((g) => g.plano)].flat()], trazido: false, guardados: {} })

const TUDO = Object.keys(EQUIPAMENTOS)
const PESOS = ['halter', 'barra', 'polia', 'maquina', 'kettlebell', 'elastico']
/** Guarda o plano em uso no lugar da modalidade dele. O treino em andamento segue, solto do plano. */
const arquivar = (e: Estado): Partial<Estado> => ({ guardados: { ...e.guardados, [e.perfil!.modo]: { plano: e.plano, prox: e.prox, equip: e.perfil!.equip, trazido: e.trazido, dias: e.perfil!.dias, inicio: e.inicio } }, ativa: e.ativa?.origem?.lista === 'plano' ? { ...e.ativa, origem: null } : e.ativa })
/** Vai de academia para calistenia, ou volta. Cada modalidade continua de onde parou. */
export function trocarModo(modo: Modo, extra: Partial<Perfil> = {}) {
  mudar((e) => {
    if (!e.perfil || e.perfil.modo === modo) return {}
    const saida = arquivar(e)
    const { [modo]: volta, ...guardados } = saida.guardados!
    // Academia tem máquinas. Quem vinha do peso do corpo não marcou nenhuma.
    const falta = modo === 'musculacao' ? !e.perfil.equip.includes('maquina') : modo === 'mista' && !e.perfil.equip.some((q) => PESOS.includes(q))
    const perfil = { ...e.perfil, ...extra, modo, equip: volta?.equip ?? (falta ? TUDO : e.perfil.equip), dias: volta?.dias ?? e.perfil.dias }
    return { ...saida, guardados, perfil, plano: volta?.plano ?? gerar(perfil), prox: volta?.prox ?? 0, trazido: volta?.trazido ?? false, inicio: volta?.inicio ?? '' }
  })
}
/** Mesmo jeito de treinar, outro equipamento. O plano anterior vai para Montados por você. */
export const refazerPlano = (equip: string[]) => mudar((e) => { const perfil = { ...e.perfil!, equip }; return { perfil, plano: gerar(perfil), prox: 0, trazido: false, meus: [...e.meus, ...e.plano], ativa: arquivar(e).ativa } })
/** Põe treinos de fora como plano. O plano em uso nunca some: vai para a modalidade dele ou para Montados por você. */
export function usarPlano(dias: Dia[], cargas: Record<string, number> = {}, inicio = '') {
  mudar((e) => {
    const p = e.perfil!
    const usados = dias.flatMap((d) => d.itens.map((i) => ex(i.ex)))
    const pesa = usados.some(comCarga)
    const modo: Modo = p.modo === 'mista' ? 'mista' : pesa ? 'musculacao' : 'calistenia'
    const fixos = dias.flatMap((d) => (d.quando ?? []).map(([, x]) => x))
    const perfil = { ...p, modo, ...(fixos.length && { dias: [...new Set(fixos)].sort() }), equip: [...new Set([...p.equip, ...usados.flatMap((x) => x.eq)])] }
    const troca = modo !== p.modo ? arquivar(e) : { meus: [...e.meus, ...e.plano], ativa: arquivar(e).ativa }
    // Carga que o app já conhece vale mais que a do papel.
    const novas = Object.fromEntries(Object.entries(cargas).filter(([id]) => !e.cargas[id]?.kg).map(([id, kg]) => [id, { kg, falhas: 0 }]))
    const deAntes = modo !== p.modo ? e.guardados[modo] : undefined
    const { [modo]: _, ...guardados } = { ...(troca.guardados ?? e.guardados) }
    return { ...troca, ...(deAntes?.trazido && { meus: [...e.meus, ...deAntes.plano] }), guardados, perfil, plano: dias, prox: 0, trazido: true, inicio: inicio || semana(dataDe())[0], cargas: { ...e.cargas, ...novas } }
  })
}

export function comecar(dia: Dia, tipo: Tipo, origem: Origem, aquece: string[] = []) {
  const leve = tipo === 'treino' && semanaLeve(atual, dataDe())
  if (leve) dia = aliviar(dia)
  mudar(() => ({ ativa: { ...(leve && { leve }), tipo, dia, origem, marca: Date.now(), antes: 0, gasto: dia.itens.map(() => 0), i: 0, feitas: dia.itens.map(() => []), aquece, descansoAte: 0 } }))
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
    ex: a.dia.itens.map((i, k) => ({ id: i.ex, s: a.feitas[k], t: a.gasto[k] })).filter((x) => x.s.length), ...(a.leve && { leve: true }),
  }
  const cargas = { ...e.cargas }
  const mudancas: Mudanca[] = []
  const listas = { plano: e.plano, meus: e.meus }
  if (a.tipo !== 'mobilidade' && !a.leve && e.perfil) {
    a.dia.itens.forEach((i, k) => {
      if (!a.feitas[k].length) return
      // O treino rápido tem menos séries que o plano; a progressão usa sempre a meta do plano.
      const daOrigem = a.origem && listas[a.origem.lista][a.origem.i]?.itens.find((o) => o.ex === i.ex)
      const daQui = daOrigem ?? i
      const r = avaliar(daQui, a.feitas[k], cargas[i.ex], e.perfil!)
      cargas[i.ex] = r.acao === 'avanca' || r.acao === 'recua' ? { kg: 0, falhas: 0 } : r.carga
      if (r.acao !== 'mantem') mudancas.push({ ex: i.ex, acao: r.acao, kg: r.carga.kg, novo: r.item })
      if (r.item.ex !== i.ex || r.item.hi !== daQui.hi) {
        // A nova variação vale para o plano inteiro. A nova faixa, só onde a faixa era a mesma: um mês pode pedir outra em cada semana.
        for (const l of ['plano', 'meus'] as const) {
          listas[l] = listas[l].map((d) => (d.itens.some((o) => o.ex === r.item.ex && r.item.ex !== i.ex) ? d : { ...d, itens: d.itens.map((o) => (o.ex !== i.ex ? o : r.item.ex !== i.ex || (o.lo === daQui.lo && o.hi === daQui.hi) ? { ...r.item, s: o.s } : o)) }))
        }
      }
    })
  }
  const log = [...e.log, sessao]
  const treinos = log.filter((s) => s.tipo !== 'mobilidade').length
  if (e.perfil?.nivel === 1 && treinos === 12 && !e.trazido) {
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

const ultimas = (log: Sessao[], id: string) => log.filter((s) => s.tipo !== 'mobilidade' && !s.leve).flatMap((s) => s.ex).filter((x) => x.id === id && x.s.length).at(-1)?.s
/** Troca o histórico e refaz o que depende dele: a próxima carga do que mudou por último e o recorde de dias. */
function trocarLog(e: Estado, log: Sessao[], ids: string[]): Partial<Estado> {
  const cargas = { ...e.cargas }
  for (const id of new Set(ids)) {
    const s = ultimas(log, id)
    if (JSON.stringify(s) === JSON.stringify(ultimas(e.log, id))) continue
    if (!s) { delete cargas[id]; continue }
    const item = [...e.plano, ...e.meus].flatMap((d) => d.itens).find((i) => i.ex === id)
    cargas[id] = item && !item.esc && e.perfil ? avaliar(item, s, undefined, e.perfil).carga : { kg: s[s.length - 1][1], falhas: 0 }
  }
  return { log, cargas, recorde: Math.max(e.recorde, maiorCorrida(log.map((s) => s.d), e.seguros)) }
}
const porData = (l: Sessao[]) => l.sort((a, b) => a.d.localeCompare(b.d))
/** Corrige (`i` do histórico), cria (`i` nulo) ou apaga (`nova` nula) um treino. Treino anotado depois não dá presilha. */
export function guardarSessao(i: number | null, nova: Sessao | null) {
  mudar((e) => {
    const log = i === null ? [...e.log, nova!] : e.log.flatMap((s, k) => (k !== i ? [s] : nova ? [nova] : []))
    return trocarLog(e, porData(log), [...(i === null ? [] : e.log[i].ex), ...(nova?.ex ?? [])].map((x) => x.id))
  })
}
/** Junta treinos de outro app, sem repetir os que já estão aqui. Devolve quantos entraram. */
export const ineditos = (e: Estado, l: Sessao[]) => { const tem = new Set(e.log.map((s) => `${s.d}|${s.nome}`)); return l.filter((s) => !tem.has(`${s.d}|${s.nome}`)) }
export const importar = (l: Sessao[]) => mudar((e) => trocarLog(e, porData([...e.log, ...l]), l.flatMap((s) => s.ex.map((x) => x.id))))

/** Tira do plano o que incomoda a região e põe algo que não incomoda. */
export function registrarDor(dor: Dor) {
  mudar((e) => {
    if (!e.perfil || e.perfil.dores.includes(dor)) return {}
    const perfil = { ...e.perfil, dores: [...e.perfil.dores, dor] }
    return { perfil, plano: gerar(perfil), ...resgatar(e) }
  })
}

/** Emblemas por dias em sequência: o ferro esquenta, vai à forja, ganha têmpera e vira lenda. */
export const EMBLEMAS = [
  { dias: 25, nome: 'Ferro Quente', desc: 'O hábito pegou fogo' },
  { dias: 50, nome: 'Forja Acesa', desc: 'Você se molda todo dia' },
  { dias: 100, nome: 'Aço Temperado', desc: 'Já não quebra fácil' },
  { dias: 365, nome: 'Lenda da Forja', desc: 'Um ano sem deixar apagar' },
]

/** Tira um exercício próprio das listas e dos treinos. O histórico continua sabendo o nome dele. */
export function tirarMeu(id: string) {
  const sem = (d: Dia) => (d.itens.some((i) => i.ex === id) ? { ...d, itens: d.itens.filter((i) => i.ex !== id) } : d)
  mudar((e) => ({ proprios: e.proprios.map((p) => (p.id === id ? { ...p, oculto: true } : p)), plano: e.plano.map(sem), meus: e.meus.map(sem), guardados: Object.fromEntries(Object.entries(e.guardados).map(([m, g]) => [m, { ...g, plano: g.plano.map(sem) }])), agenda: Object.fromEntries(Object.entries(e.agenda).map(([d, x]) => [d, sem(x)] as const).filter(([, x]) => x.itens.length)) }))
}

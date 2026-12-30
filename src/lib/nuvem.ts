import { useEffect, useState } from 'preact/hooks'
import { abrirDia, estado, mudar, validar } from '../estado'
import { apagarConta as apagarNoServidor, banco, confere, publicar, sair, sessao, temConta } from './amigos'
import { planejar } from './avisos'
import { ex, incomoda } from './base'
import { baseDe, juntar, marca, paraCopia, type Base } from './copia'
import { cumprirAvisos, desligarAvisos, esquecerEscolha, renovarAvisos } from './empurra'

/** Histórico guardado na conta: envia, traz e junta. */
const CHAVE = 'awesome-shape-copia'
interface Guia { /** Conta a que os dados deste aparelho pertencem. */ dono: string; /** Sem valor até a pessoa responder. */ ligada?: boolean; versao: number; base: Base | null; em?: number }
const NOVA: Guia = { dono: '', versao: 0, base: null }
const ler = (): Guia => { try { return { ...NOVA, ...JSON.parse(localStorage.getItem(CHAVE) ?? '{}') } } catch { return NOVA } }
export type Situacao = 'parada' | 'andando' | 'ok' | 'erro' | 'outra' | 'versao'
let situacao: Situacao = 'parada'
let falha = ''
const ouvintes = new Set<() => void>()
const avisa = () => ouvintes.forEach((o) => o())
function grava(x: Partial<Guia>) {
  // Sem espaço, a próxima vez junta tudo de novo a partir do servidor.
  try { localStorage.setItem(CHAVE, JSON.stringify({ ...ler(), ...x })) } catch { /* segue */ }
  avisa()
}
const fica = (s: Situacao, erro = '') => { situacao = s; falha = erro; avisa() }

export function useNuvem() {
  const [, repinta] = useState(0)
  useEffect(() => { const o = () => repinta((n) => n + 1); ouvintes.add(o); return () => void ouvintes.delete(o) }, [])
  const { ligada, em } = ler()
  return { ligada: temConta() ? ligada : false, em, situacao, falha }
}

let vendo = 0
/** Uma ida e volta com o servidor. `forca` olha se outro aparelho gravou, mesmo sem mudança aqui. */
async function trocar(forca: boolean) {
  const g = ler()
  // No meio do treino, trocar o plano por baixo da pessoa seria pior que esperar.
  if (!temConta() || !g.ligada || estado().ativa) return
  const parado = () => { const b = ler().base; return !!b && marca(b) === marca(baseDe(paraCopia(estado()))) }
  if (!forca && Date.now() - vendo < 60000 && parado()) return
  fica('andando')
  const b = await banco()
  const s = await sessao(b)
  if (!s) return fica('parada')
  if (g.dono && g.dono !== s.user.id) return fica('outra')
  for (let vez = 0; vez < 4; vez++) {
    const { versao, base } = ler()
    const la = confere<{ versao: number; desligada?: boolean } | null>(await b.from('copias').select('versao').eq('id', s.user.id).maybeSingle())
    vendo = Date.now()
    if (la && la.versao !== versao) {
      const c = confere<{ dados: string | null; versao: number } | null>(await b.from('copias').select('dados, versao').eq('id', s.user.id).maybeSingle())
      if (!c) continue
      // Desligada em outro aparelho.
      if (c.dados === null) { grava({ ligada: false, versao: c.versao, base: null }); return fica('parada') }
      const r = validar(JSON.parse(c.dados))
      // Um app mais novo gravou algo que este não entende. Não toca em nada até atualizar.
      if (!r) return fica('versao')
      if (estado().ativa) return fica('parada')
      const primeira = !base
      mudar((e) => juntar(e, r, base))
      // Daqui em diante a comparação é com o que acabou de chegar. Se o envio falhar, nada entra em dobro.
      grava({ dono: s.user.id, versao: c.versao, base: baseDe(paraCopia(r)) })
      if (primeira) mudar((e) => (e.perfil && !e.trazido && e.plano.some((d) => d.itens.some((i) => incomoda(ex(i.ex), e.perfil!.dores))) ? { perfil: { ...e.perfil, conferir: true } } : {}))
      abrirDia()
    } else if (!la && versao) grava({ versao: 0, base: null })
    if (parado()) { grava({ em: Date.now() }); return fica('ok') }
    const vai = paraCopia(estado())
    const lida = ler().versao
    const { data, error } = await b.rpc('guardar_copia', { novos: JSON.stringify(vai), lida })
    if (error?.message.includes('copia_mudou')) continue
    grava({ dono: s.user.id, versao: confere<number>({ data, error }), base: baseDe(vai), em: Date.now() })
    return fica('ok')
  }
  throw new Error('Outro aparelho está gravando ao mesmo tempo. Tente de novo em um minuto.')
}

let agendado = ''
/** Manda a lista de avisos do próximo mês. Quem não ligou notificação em nenhum aparelho não tem nada guardado. */
async function agendar() {
  const lista = planejar(estado())
  const texto = JSON.stringify(lista)
  if (texto === agendado) return
  const b = await banco()
  if (!(await sessao(b))) return
  confere(await b.rpc('agendar_avisos', { lista }))
  agendado = texto
}
export const reagendar = () => { agendado = '' }

let fila: Promise<void> = Promise.resolve()
/** Mantém a conta em dia: histórico, sequência que os amigos veem e agenda de avisos. Uma chamada de cada vez. */
export function manter(forca = false): Promise<void> {
  return (fila = fila.then(async () => {
    if (!temConta()) return
    await trocar(forca).catch((e) => fica('erro', e instanceof TypeError ? 'Sem internet. O app tenta de novo sozinho.' : (e as Error).message))
    // Os treinos de outra conta não podem aparecer como sendo desta.
    if (situacao === 'outra') return
    await publicar(estado()).catch(() => {})
    await agendar().catch(() => {})
  }))
}

/** Quem disse sim às notificações antes de ter conta não precisa pedir outra vez. */
async function cumprir() {
  if (!(await cumprirAvisos())) return
  reagendar()
  await manter()
}
/** Depois de criar conta ou entrar: liga a cópia, traz o que houver e liga as notificações já aceitas. */
export async function chegou() {
  grava({ ligada: true })
  await manter(true)
  void cumprir().catch(() => {})
}
export async function ligarCopia() { grava({ ligada: true, versao: 0, base: null }); await religar(); await manter(true) }
/** Quem tinha desligado deixou uma linha vazia no servidor: começa dela. */
async function religar() {
  const b = await banco(), s = await sessao(b)
  if (!s) return
  const c = confere<{ dados: string | null; versao: number } | null>(await b.from('copias').select('dados, versao').eq('id', s.user.id).maybeSingle())
  if (c && c.dados === null) grava({ versao: c.versao })
}
/** Para de guardar e apaga o que está no servidor. O aparelho continua com tudo. */
export async function desligarCopia() {
  const b = await banco()
  for (let vez = 0; vez < 3; vez++) {
    const s = await sessao(b)
    if (!s) return
    const la = confere<{ versao: number } | null>(await b.from('copias').select('versao').eq('id', s.user.id).maybeSingle())
    const { data, error } = await b.rpc('guardar_copia', { novos: null, lida: la?.versao ?? 0 })
    if (error?.message.includes('copia_mudou')) continue
    grava({ ligada: false, versao: confere<number>({ data, error }), base: null })
    return fica('parada')
  }
}
export const adiarCopia = () => grava({ ligada: false })
/** Os treinos do aparelho são de outra conta. Junta com os desta, ou fica só com os desta. */
export async function resolverOutra(junta: boolean) {
  if (!junta) mudar((e) => ({ ...validar({ v: 1, plano: [], prox: 0, meus: [], cargas: {}, log: [], seguros: [], presilhas: 0, recorde: 0, voltas: 0, aulas: [] })!, tema: e.tema, eu: e.eu, comparar: e.comparar }))
  grava({ dono: '', versao: 0, base: null })
  fica('parada')
  await manter(true)
}

/** Backup restaurado: o que ele não tem não pode sumir da conta. O plano e as cargas dele valem. */
export const aoRestaurar = () => { const { base } = ler(); if (base) grava({ base: { ...base, listas: {} } }) }

export async function sairDaConta() {
  // Última chance de guardar o que falta. Sem internet, sai assim mesmo: o aparelho continua com tudo.
  await Promise.race([manter(true), new Promise((ok) => setTimeout(ok, 5000))])
  await desligarAvisos().catch(() => {})
  await sair()
  reagendar()
  fica('parada')
}
export async function apagarConta() {
  await desligarAvisos().catch(() => {})
  await apagarNoServidor()
  localStorage.removeItem(CHAVE)
  reagendar()
  fica('parada')
}
/** Para "Apagar meus dados": sem isto, a conta traria tudo de volta na mesma hora. */
export async function esquecerTudo() {
  if (temConta()) { await desligarAvisos().catch(() => {}); await sair() }
  localStorage.removeItem(CHAVE)
  esquecerEscolha()
}

/** Ao abrir o app. */
export const abrir = () => { void manter(true); void renovarAvisos().then(cumprir).catch(() => {}) }

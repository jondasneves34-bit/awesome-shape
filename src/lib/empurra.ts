import { estado } from '../estado'
import { banco, confere, temConta } from './amigos'

/** Notificações deste aparelho. Quem entrega é o servidor, mesmo com o app fechado. */
const CHAVE = 'awesome-shape-avisos'
const QUER = 'awesome-shape-avisos-quer'
const DISPENSOU = 'awesome-shape-avisos-nao'
const iphone = () => /iPhone|iPad/.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.userAgent))
export type Pode = 'ligadas' | 'desligadas' | 'bloqueadas' | 'instalar' | 'nao'
export function situacaoAvisos(): Pode {
  // No iPhone, só o app instalado na Tela de Início recebe notificação.
  if (!('PushManager' in window && 'Notification' in window && 'serviceWorker' in navigator)) return iphone() ? 'instalar' : 'nao'
  if (Notification.permission === 'denied') return 'bloqueadas'
  return Notification.permission === 'granted' && localStorage.getItem(CHAVE) ? 'ligadas' : 'desligadas'
}
const bytes = (t: string) => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
/** O navegador às vezes não responde. Sem limite, a pessoa ficaria olhando para um botão parado. */
const ate = <T,>(seg: number, p: Promise<T>, erro: string) => Promise.race([p, new Promise<never>((_, nao) => setTimeout(() => nao(new Error(erro)), seg * 1000))])
async function registrar() {
  const b = await banco()
  const reg = await ate(10, navigator.serviceWorker.ready, 'O app ainda está terminando de instalar. Feche, abra e tente de novo.')
  let i = await reg.pushManager.getSubscription()
  if (!i) {
    const chave = confere<string | null>(await b.rpc('chave_avisos'))
    if (!chave) throw new Error('As notificações ainda não estão prontas no servidor. Tente de novo em alguns minutos.')
    const erro = 'O navegador não conseguiu ligar as notificações. Tente de novo em um minuto.'
    i = await ate(20, reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(chave) }).catch(() => { throw new Error(erro) }), erro)
  }
  const { endpoint, keys } = i.toJSON()
  confere(await b.rpc('registrar_aparelho', { endereco: endpoint, chave: keys!.p256dh, segredo: keys!.auth, fuso: Intl.DateTimeFormat().resolvedOptions().timeZone, amigos: estado().avisos.amigos }))
}
/** Quem disse não, ou desligou, não ouve o convite de novo. */
export function dispensarAvisos() { localStorage.setItem(DISPENSOU, '1'); localStorage.removeItem(QUER) }
export const avisosDispensados = () => !!localStorage.getItem(DISPENSOU)
/** Disse sim antes de ter conta. */
export const querAvisos = () => !!localStorage.getItem(QUER)
export function esquecerEscolha() { for (const c of [CHAVE, QUER, DISPENSOU]) localStorage.removeItem(c) }
/** Precisa vir de um toque: os navegadores só perguntam assim. Sem conta, guarda o sim e devolve `false`. */
export async function ligarAvisos() {
  const r = await Notification.requestPermission()
  if (r === 'denied') throw new Error('As notificações estão bloqueadas para este app. Libere nas configurações do celular ou do navegador.')
  if (r !== 'granted') throw new Error('Sem a permissão, não dá para avisar. Quando quiser, é só tocar de novo.')
  localStorage.setItem(QUER, '1')
  return cumprirAvisos()
}
/** Liga sozinho para quem já disse sim e deu a permissão. Se falhar, a próxima abertura tenta de novo. */
export async function cumprirAvisos() {
  if (!querAvisos() || !temConta() || Notification.permission !== 'granted') return false
  await registrar()
  localStorage.setItem(CHAVE, '1')
  localStorage.removeItem(QUER)
  return true
}
export async function desligarAvisos() {
  localStorage.removeItem(CHAVE)
  localStorage.removeItem(QUER)
  if (!('serviceWorker' in navigator)) return
  const i = await (await navigator.serviceWorker.getRegistration())?.pushManager?.getSubscription()
  if (!i) return
  if (temConta()) await banco().then((b) => b.rpc('esquecer_aparelho', { endereco: i.endpoint }))
  await i.unsubscribe()
}
/** O navegador troca o endereço de tempos em tempos. Renova ao abrir o app e quando muda a escolha sobre amigos. */
export const renovarAvisos = async () => { if (temConta() && situacaoAvisos() === 'ligadas') await registrar() }

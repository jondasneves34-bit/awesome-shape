import type { Session, SupabaseClient } from '@supabase/supabase-js'
import type { Estado } from '../estado'
import { ex, existe } from './base'
import { lerNumeros, numerosDe, type Numeros } from './placar'
import type { Cor, Dia } from './plano'
import { corrente, dataDe, somar } from './sequencia'

const { VITE_SUPABASE_URL: SERVIDOR, VITE_SUPABASE_PUBLISHABLE_KEY: CHAVE } = import.meta.env
/** Sem endereço no build, o app segue sem a parte de amigos. */
export const ligado = !!(SERVIDOR && CHAVE)
const CONTA = 'awesome-shape-conta'
export const temConta = () => ligado && !!localStorage.getItem(CONTA)

let cliente: Promise<SupabaseClient> | null = null
/** A biblioteca só baixa quando a pessoa usa a parte de amigos. */
const banco = () => (cliente ??= import('@supabase/supabase-js')
  .then(({ createClient }) => createClient(SERVIDOR, CHAVE, { auth: { storageKey: CONTA, detectSessionInUrl: false } }))
  .catch((e) => { cliente = null; throw e }))

export interface Pessoa { id: string; apelido: string; codigo: string; sequencia: number; recorde: number; vale_ate: string | null; treinou_em: string | null }
export interface Recebido { id: string; de: string; dia: Dia | null }
export interface Turma { eu: Pessoa; amigos: Pessoa[]; pedidos: Pessoa[]; enviados: { para: string; criada_em: string }[]; treinos: Recebido[]; /** Números de quem compara, por pessoa. */ numeros: Record<string, Numeros>; /** Nulo quando o servidor ainda não tem o placar. */ grupos: Grupo[] | null }
export interface Membro extends Omit<Pessoa, 'codigo'> { numeros: Numeros | null }
export interface Grupo { id: string; nome: string; aceito: boolean; convidado_por: string | null; total: number; pendentes: number; membros: Membro[] }

const TEXTOS: Record<string, string> = {
  sem_perfil: 'Crie seu perfil antes.',
  codigo_errado: 'Nenhuma conta tem este código. Confira com a pessoa.',
  codigo_proprio: 'Este é o seu código. Peça o da outra pessoa.',
  pedidos_demais: 'Você tem 20 pedidos sem resposta. Cancele algum antes de enviar outro.',
  nao_e_amigo: 'Vocês não são mais amigos no app.',
  fora_do_grupo: 'Este grupo não existe mais ou você saiu dele.',
  grupo_pequeno: 'Escolha pelo menos dois amigos.',
  grupo_cheio: 'O grupo já tem 20 pessoas, contando os convites.',
  grupos_demais: 'Você já está em 10 grupos. Saia de algum antes.',
  treinos_demais: 'Esta pessoa ainda tem 10 treinos seus para abrir. Tente mais tarde.',
}
/** Lança um texto pronto para a tela. */
function confere<T>({ data, error }: { data: T; error: { message: string; status?: number } | null }): T {
  if (!error) return data
  const sabido = Object.keys(TEXTOS).find((k) => error.message.includes(k))
  throw new Error(sabido ? TEXTOS[sabido] : error.status === 429 ? 'Muitas tentativas seguidas. Espere um pouco.' : 'Não consegui falar com o servidor. Confira a internet e tente de novo.')
}

/** Falha ao renovar a sessão sem internet é erro, não falta de conta. */
const sessao = async (b: SupabaseClient) => confere<{ session: Session | null }>(await b.auth.getSession()).session

/** Só o que os amigos podem ver: a sequência e até quando ela vale, contando as presilhas. */
export function resumo(e: Pick<Estado, 'log' | 'seguros' | 'presilhas' | 'recorde'>, hoje: string) {
  const feitos = e.log.map((s) => s.d)
  const dias = corrente({ feitos, seguros: e.seguros }, hoje)
  const ultimo = [...dias, ...(dias.length ? e.seguros.filter((d) => d <= hoje) : [])].sort().pop()
  return { sequencia: dias.length, recorde: e.recorde, vale_ate: ultimo ? somar(ultimo, 1 + e.presilhas) : null, treinou_em: feitos.sort().pop() ?? null }
}
/** O número guardado para de valer quando o amigo some. */
export const sequenciaDe = (p: Pick<Pessoa, 'sequencia' | 'vale_ate'>, hoje: string) => (p.vale_ate && p.vale_ate >= hoje ? p.sequencia : 0)

const inteiro = (n: unknown, min: number, max: number) => Math.min(max, Math.max(min, Math.round(Number(n)) || min))
/** Treino vindo de outra pessoa: confere tudo e traz os números para os limites do app. */
export function receber(x: { nome: string; cor: string; itens: unknown }): Dia | null {
  if (!Array.isArray(x.itens)) return null
  const vistos = new Set<string>()
  const itens = x.itens.filter((i) => typeof i?.ex === 'string' && existe(i.ex) && !vistos.has(i.ex) && vistos.add(i.ex)).slice(0, 20)
    .map((i) => { const hi = inteiro(i.hi, 1, 600); return { ex: i.ex as string, s: inteiro(i.s, 1, 8), lo: Math.min(hi, inteiro(i.lo, 1, 600)), hi, r: inteiro(i.r, 0, 300), rir: inteiro(i.rir, 0, 5), ...(i.sup === true && { sup: true }) } })
  return itens.length ? { nome: String(x.nome).slice(0, 40), cor: x.cor as Cor, itens } : null
}

let enviado = ''
/** O que vai para o servidor. Os números só entram quando a pessoa ligou a comparação. */
const pacote = (e: Estado) => JSON.stringify([resumo(e, dataDe()), e.comparar ? numerosDe(e, dataDe()) : null])
/** Atualiza a sequência que os amigos veem. Sem internet, fica para a próxima vez que o app abrir. */
export async function publicar(e: Estado) {
  if (!temConta()) return
  const novo = pacote(e)
  if (enviado === novo) return
  const [r, dados] = JSON.parse(novo)
  const b = await banco()
  const s = await sessao(b)
  if (!s) return
  const { error } = await b.from('perfis').update(r).eq('id', s.user.id)
  const n = dados && !error ? await b.from('numeros').upsert({ id: s.user.id, dados }) : { error }
  if (!n.error) enviado = novo
}
/** Liga ou desliga a comparação. Desligar apaga os números do servidor. */
export async function mostrarNumeros(eu: string, e: Estado, sim: boolean) {
  const t = (await banco()).from('numeros')
  confere(await (sim ? t.upsert({ id: eu, dados: numerosDe(e, dataDe()) }) : t.delete().eq('id', eu)))
}

export async function criarConta(apelido: string, e: Estado) {
  const b = await banco()
  if (!(await sessao(b))) confere(await b.auth.signInAnonymously())
  const r = await b.from('perfis').insert({ apelido })
  // 23505: o perfil já tinha sido criado e a resposta se perdeu no caminho.
  if (r.error?.code !== '23505') confere(r)
  enviado = ''
  await publicar(e)
}

/** Nulo quando a conta ainda não tem perfil. */
export async function carregar(): Promise<Turma | null> {
  const b = await banco()
  const s = await sessao(b)
  if (!s) return null
  const id = s.user.id
  const [p, a, t, n, g] = await Promise.all([b.from('perfis').select('*'), b.from('amizades').select('*'), b.from('treinos').select('*').eq('para', id).order('criado_em'), b.from('numeros').select('*'), b.rpc('meus_grupos')])
  const perfis: Pessoa[] = confere(p) ?? []
  const pares: { de: string; para: string; aceita: boolean; criada_em: string }[] = confere(a) ?? []
  const treinos: { id: string; de: string; nome: string; cor: string; itens: unknown }[] = confere(t) ?? []
  // Servidor sem a parte do placar: o resto da tela continua funcionando.
  const falta = [n, g].some((x) => ['PGRST205', 'PGRST202', '42P01', '42883'].includes(x.error?.code ?? ''))
  const numeros: { id: string; dados: unknown }[] = falta ? [] : (confere(n) ?? [])
  const grupos: Grupo[] | null = falta ? null : (confere(g) ?? [])
  const eu = perfis.find((x) => x.id === id)
  if (!eu) return null
  const ids = (l: typeof pares) => new Set(l.map((x) => (x.de === id ? x.para : x.de)))
  const amigos = ids(pares.filter((x) => x.aceita))
  const pedidos = ids(pares.filter((x) => !x.aceita && x.para === id))
  return {
    eu, amigos: perfis.filter((x) => amigos.has(x.id)), pedidos: perfis.filter((x) => pedidos.has(x.id)),
    enviados: pares.filter((x) => !x.aceita && x.de === id), treinos: treinos.map((x) => ({ id: x.id, de: x.de, dia: receber(x) })),
    numeros: Object.fromEntries(numeros.flatMap((x) => { const l = lerNumeros(x.dados); return l ? [[x.id, l]] : [] })),
    grupos: grupos && grupos.map((x) => ({ ...x, membros: x.membros.map((m) => ({ ...m, numeros: lerNumeros(m.numeros) })) })),
  }
}

export const pedir = async (codigo: string): Promise<'amigos' | 'pedido'> => confere(await (await banco()).rpc('pedir_amizade', { codigo_amigo: codigo }))
export const aceitar = async (eu: string, de: string) => { confere(await (await banco()).from('amizades').update({ aceita: true }).eq('de', de).eq('para', eu)) }
/** Serve para recusar, cancelar e desfazer. */
export const desfazer = async (eu: string, outro: string) => { confere(await (await banco()).from('amizades').delete().or(`and(de.eq.${eu},para.eq.${outro}),and(de.eq.${outro},para.eq.${eu})`)) }
export const enviarTreino = async (amigo: string, d: Dia) => {
  // Exercício criado pela pessoa não existe no aparelho do amigo.
  const itens = d.itens.filter((i) => !ex(i.ex).meu)
  if (!itens.length) throw new Error('Este treino só tem exercícios criados por você, que não existem no app do seu amigo.')
  confere(await (await banco()).rpc('enviar_treino', { amigo, nome: d.nome, cor: d.cor, itens: itens.map(({ ex, s, lo, hi, r, rir }) => ({ ex, s, lo: Math.min(600, lo), hi: Math.min(600, hi), r, rir })) }))
}
export const criarGrupo = async (nome: string, amigos: string[]) => { confere(await (await banco()).rpc('criar_grupo', { nome, amigos })) }
export const convidarGrupo = async (grupo: string, amigo: string) => { confere(await (await banco()).rpc('convidar_grupo', { grupo, amigo })) }
/** Aceita o convite, ou recusa e sai. */
export const responderGrupo = async (grupo: string, aceita: boolean) => { confere(await (await banco()).rpc('responder_grupo', { grupo, aceita })) }
export const apagarTreino = async (id: string) => { confere(await (await banco()).from('treinos').delete().eq('id', id)) }
export const mudarApelido = async (id: string, apelido: string) => { confere(await (await banco()).from('perfis').update({ apelido }).eq('id', id)) }
export async function apagarConta() {
  const b = await banco()
  confere(await b.rpc('apagar_conta'))
  await b.auth.signOut({ scope: 'local' })
  localStorage.removeItem(CONTA)
  enviado = ''
}

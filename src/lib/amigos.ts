import type { Session, SupabaseClient } from '@supabase/supabase-js'
import type { Estado, Eu } from '../estado'
import { ex, existe } from './base'
import { lerNumeros, numerosDe, type Numeros } from './placar'
import type { Cor, Dia } from './plano'
import { corrente, dataDe, somar } from './sequencia'

const { VITE_SUPABASE_URL: SERVIDOR, VITE_SUPABASE_PUBLISHABLE_KEY: CHAVE } = import.meta.env
/** Sem endereço no build, o app segue sem a parte de amigos. */
export const ligado = !!(SERVIDOR && CHAVE)
export const CONTA = 'awesome-shape-conta'
export const temConta = () => ligado && !!localStorage.getItem(CONTA)

let cliente: Promise<SupabaseClient> | null = null
/** A biblioteca só baixa quando a pessoa usa a parte de amigos. */
export const banco = () => (cliente ??= import('@supabase/supabase-js')
  .then(({ createClient }) => createClient(SERVIDOR, CHAVE, { auth: { storageKey: CONTA, detectSessionInUrl: false } }))
  .catch((e) => { cliente = null; throw e }))

export interface Pessoa { id: string; apelido: string; codigo: string; /** Nulo em conta criada antes de existir usuário e senha. */ usuario?: string | null; visual?: number | null; foto?: string | null; na_busca?: boolean; sequencia: number; recorde: number; vale_ate: string | null; treinou_em: string | null }
/** O que se vê de alguém antes da amizade. */
export interface Cartao { id: string; apelido: string; usuario: string | null; visual: number | null; relacao: 'eu' | 'amigos' | 'enviado' | 'recebido' | null }
export interface Recebido { id: string; de: string; dia: Dia | null }
export interface Turma { eu: Pessoa; amigos: Pessoa[]; pedidos: Pessoa[]; enviados: { para: string; criada_em: string }[]; treinos: Recebido[]; /** Números de quem compara, por pessoa. */ numeros: Record<string, Numeros>; /** Nulo quando o servidor ainda não tem o placar. */ grupos: Grupo[] | null }
export interface Membro extends Omit<Pessoa, 'codigo'> { numeros: Numeros | null }
export interface Grupo { id: string; nome: string; aceito: boolean; convidado_por: string | null; total: number; pendentes: number; membros: Membro[] }

const TEXTOS: Record<string, string> = {
  sem_perfil: 'Crie sua conta antes.',
  codigo_errado: 'Não encontrei esta pessoa. Ela pode ter mudado de usuário.',
  codigo_proprio: 'Este convite é seu. Mande para outra pessoa.',
  usuario_em_uso: 'Este usuário já tem dono. Tente outro.',
  usuario_invalido: 'Use de 3 a 20 letras sem acento, números, ponto ou sublinhado.',
  senha_curta: 'A senha precisa ter pelo menos 8 caracteres.',
  weak_password: 'A senha precisa ter pelo menos 8 caracteres.',
  same_password: 'Esta já é a sua senha.',
  invalid_credentials: 'Usuário ou senha não conferem.',
  pedidos_demais: 'Você tem 20 pedidos sem resposta. Cancele algum antes de enviar outro.',
  nao_e_amigo: 'Vocês não são mais amigos no app.',
  fora_do_grupo: 'Este grupo não existe mais ou você saiu dele.',
  grupo_pequeno: 'Escolha pelo menos dois amigos.',
  grupo_cheio: 'O grupo já tem 20 pessoas, contando os convites.',
  grupos_demais: 'Você já está em 10 grupos. Saia de algum antes.',
  copia_grande: 'Seu histórico passou do tamanho que a conta guarda. Ele continua inteiro neste aparelho.',
  treinos_demais: 'Esta pessoa ainda tem 10 treinos seus para abrir. Tente mais tarde.',
}
/** Lança um texto pronto para a tela. */
export function confere<T>({ data, error }: { data: T; error: { message: string; status?: number; code?: string } | null }): T {
  if (!error) return data
  const sabido = Object.keys(TEXTOS).find((k) => error.message.includes(k) || error.code === k)
  throw new Error(sabido ? TEXTOS[sabido] : error.status === 429 ? 'Muitas tentativas seguidas. Espere um pouco.' : 'Não consegui falar com o servidor. Confira a internet e tente de novo.')
}

/** Para respostas de login, em que só o erro interessa. */
const certo = ({ error }: { error: { message: string; status?: number; code?: string } | null }) => { confere({ data: null, error }) }

/** Falha ao renovar a sessão sem internet é erro, não falta de conta. */
export const sessao = async (b: SupabaseClient) => confere<{ session: Session | null }>(await b.auth.getSession()).session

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
  // Aparelho novo, ainda sem treinos: não pode zerar a sequência que o outro já publicou.
  if (!temConta() || !e.log.length) return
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

/** O login do Supabase pede um e-mail. Este é montado do usuário, não existe e nunca recebe nada. Igual ao da função `conta`. */
const emailDe = (usuario: string) => `${usuario}@usuario.awesome-shape.invalid`
/** Tira o @, os espaços e as maiúsculas que o teclado do celular põe sozinho. */
export const limparUsuario = (t: string) => t.trim().replace(/^@/, '').toLowerCase()
export const usuarioValido = (u: string) => u.length >= 3 && u.length <= 20 && /^[a-z0-9_]+(\.[a-z0-9_]+)*$/.test(u)

/** Escolhe ou troca o usuário. Quem cria o login é o servidor. */
async function conta(b: SupabaseClient, corpo: { usuario: string; senha?: string; apelido?: string }) {
  const { error } = await b.functions.invoke('conta', { body: corpo })
  if (!error) return
  const r = error.context instanceof Response ? await error.context.json().catch(() => null) : null
  confere({ data: null, error: { message: r?.erro ?? 'rede', status: error.context?.status } })
}
/** Cria a conta. Quem já tinha a antiga, sem senha, ganha usuário e continua com os mesmos amigos. */
export async function criarConta({ apelido, usuario, senha }: { apelido: string; usuario: string; senha: string }, e: Estado, visual: number) {
  const b = await banco()
  if (!(await sessao(b))) certo(await b.auth.signInAnonymously())
  await conta(b, { apelido, usuario, senha })
  // Senha nova derruba a sessão anterior.
  certo(await b.auth.signInWithPassword({ email: emailDe(usuario), password: senha }))
  enviado = ''
  // O rosto que a pessoa já tinha montado no aparelho vai junto.
  const s = await sessao(b)
  if (apelido && s) await mostrarPerfil(s.user.id, { ...e.eu, nome: apelido }, visual)
}
export async function entrar(usuario: string, senha: string) {
  certo(await (await banco()).auth.signInWithPassword({ email: emailDe(usuario), password: senha }))
  enviado = ''
}
/** Só derruba a sessão. Nas telas, use `sairDaConta`, que antes guarda o histórico. */
export async function sair() {
  await banco().then((b) => b.auth.signOut({ scope: 'local' })).catch(() => {})
  localStorage.removeItem(CONTA)
  enviado = ''
}
export const trocarUsuario = async (usuario: string) => conta(await banco(), { usuario })
export const trocarSenha = async (senha: string) => { certo(await (await banco()).auth.updateUser({ password: senha })) }
/** Nome e aparência que os amigos veem. */
export const mostrarPerfil = async (id: string, eu: Eu, visual: number) => { confere(await (await banco()).from('perfis').update({ apelido: eu.nome, visual, foto: eu.foto || null }).eq('id', id)) }
export const aparecerNaBusca = async (id: string, na_busca: boolean) => { confere(await (await banco()).from('perfis').update({ na_busca }).eq('id', id)) }
export const buscar = async (termo: string): Promise<Cartao[]> => confere(await (await banco()).rpc('buscar_pessoas', { termo })) ?? []
/** `chave` é "@usuario" ou um código antigo. */
export const verPessoa = async (chave: string): Promise<Cartao | null> => confere(await (await banco()).rpc('ver_pessoa', { chave }))
/** Pedidos, treinos e convites à espera. Sem conta ou sem internet, zero. */
export async function pendencias(): Promise<number> {
  if (!temConta()) return 0
  try { return Number((await (await banco()).rpc('pendencias')).data) || 0 } catch { return 0 }
}
export const linkDe = (usuario: string) => `${location.origin}${location.pathname}#/amigo/${usuario}`

export interface Novidade { quem: Pessoa; d: string; texto: string }
/** O que os amigos fizeram nos últimos 14 dias, do mais novo para o mais antigo. */
export function atividade(t: Pick<Turma, 'amigos' | 'numeros'>, hoje: string): Novidade[] {
  const desde = somar(hoje, -14)
  return t.amigos.flatMap((quem): Novidade[] => {
    const d = quem.treinou_em
    if (!d || d < desde || d > hoje) return []
    const u = t.numeros[quem.id]?.ultimo
    const n = sequenciaDe(quem, hoje)
    const feito = u?.d === d ? `${u.nome}, ${u.min} min` : 'Treinou'
    return [{ quem, d, texto: n > 1 ? `${feito}. ${n} dias seguidos` : feito }]
  }).sort((a, b) => b.d.localeCompare(a.d) || sequenciaDe(b.quem, hoje) - sequenciaDe(a.quem, hoje))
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
export async function apagarConta() {
  confere(await (await banco()).rpc('apagar_conta'))
  await sair()
}

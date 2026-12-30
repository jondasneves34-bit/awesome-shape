import type { ComponentChildren } from 'preact'
import { useRef, useState } from 'preact/hooks'
import { mudar, sequencia, useEstado, type Eu } from '../estado'
import { criarConta, entrar, ligado, limparUsuario, linkDe, mostrarPerfil, temConta, usuarioValido, type Turma } from '../lib/amigos'
import { querAvisos } from '../lib/empurra'
import { fotoDePerfil } from '../lib/midia'
import { chegou, useNuvem } from '../lib/nuvem'
import { motivo, useTurma } from '../lib/turma'
import { Avatar, useVisual, VISUAIS } from '../ui/Avatar'
import { Botao, Folha, ir, Seletor } from '../ui/pecas'
import { OutraConta } from '../ui/Recados'

/** As três partes da área Perfil. */
export function AbasPerfil({ atual }: { atual: 'perfil' | 'amigos' | 'ajustes' }) {
  return <Seletor rotulo="Área do perfil" valor={atual} muda={(v) => v !== atual && ir(`/${v}`)} opcoes={[['perfil', 'Perfil'], ...(ligado ? [['amigos', 'Amigos'] as const] : []), ['ajustes', 'Ajustes']]} />
}

const NOMES = ['de frente', 'com a barra nas costas', 'com halteres', 'na barra fixa', 'com a barra no alto', 'com kettlebell']
/** Nome, visual pronto ou foto. */
function EditarPerfil({ turma, pronto }: { turma: Turma | null | undefined; pronto: (aviso: string) => void }) {
  const e = useEstado()
  const inicial = useVisual()
  const [eu, muda] = useState<Eu>(e.eu)
  const [erro, falha] = useState('')
  const [ocupado, ocupa] = useState(false)
  const arquivo = useRef<HTMLInputElement>(null)
  const visual = eu.visual ?? inicial
  const nome = eu.nome.trim()
  const salvar = async () => {
    ocupa(true)
    const novo = { ...eu, nome }
    try {
      if (turma) await mostrarPerfil(turma.eu.id, novo, visual)
      mudar(() => ({ eu: novo }))
      pronto('Perfil salvo.')
    } catch (x) { falha(motivo(x)) } finally { ocupa(false) }
  }
  return (
    <form class="pilha" onSubmit={(x) => { x.preventDefault(); void salvar() }}>
      {erro && <p class="faixa-aviso" role="alert">{erro}</p>}
      <div class="rosto-grande"><Avatar de={{ visual, foto: eu.foto }} lado={104} /></div>
      <label class="campo"><span>Nome</span><input value={eu.nome} maxLength={24} autocomplete="nickname" onInput={(x) => muda({ ...eu, nome: x.currentTarget.value })} /></label>
      <div class="dupla"><Botao leve type="button" onClick={() => arquivo.current!.click()}>{eu.foto ? 'Trocar foto' : 'Usar uma foto'}</Botao>{eu.foto && <Botao leve type="button" onClick={() => muda({ ...eu, foto: '' })}>Tirar foto</Botao>}</div>
      <input ref={arquivo} type="file" accept="image/*" hidden aria-label="Foto de perfil" onChange={(x) => { const f = x.currentTarget.files?.[0]; x.currentTarget.value = ''; if (f) void fotoDePerfil(f).then((foto) => { falha(''); muda((a) => ({ ...a, foto })) }).catch((m) => falha(m.message)) }} />
      <p>Ou escolha um visual:</p>
      <div class="visuais" role="group" aria-label="Visuais">{Array.from({ length: VISUAIS }, (_, v) => <button key={v} type="button" aria-label={`Corpo ${v < 6 ? 'masculino' : 'feminino'} ${NOMES[v % 6]}`} aria-pressed={!eu.foto && visual === v} onClick={() => muda({ ...eu, visual: v, foto: '' })}><Avatar de={{ visual: v }} lado={64} /></button>)}</div>
      <Botao disabled={ocupado || (!!turma && nome.length < 2)}>Salvar perfil</Botao>
    </form>
  )
}

/** Criar conta ou entrar. `antiga` é a conta sem senha, que só precisa escolher usuário. */
export function FormConta({ faz, ocupado, antiga, entrando }: { faz: (f: () => Promise<string | void>) => Promise<boolean>; ocupado: boolean; antiga?: boolean; /** Só o formulário de entrar, para quem está começando em outro aparelho. */ entrando?: boolean }) {
  const e = useEstado()
  const visual = useVisual()
  const [novo, mudaNovo] = useState(!entrando)
  const [nome, mudaNome] = useState(e.eu.nome)
  const [usuario, mudaU] = useState('')
  const [senha, mudaS] = useState('')
  const [ve, mostra] = useState(false)
  const cria = novo || !!antiga
  const u = limparUsuario(usuario)
  const pode = usuarioValido(u) && (cria ? senha.length >= 8 && (antiga || nome.trim().length >= 2) : senha.length > 0)
  const enviar = () => void faz(async () => {
    if (!cria) { await entrar(u, senha); await chegou(); return 'Você entrou. Seu histórico já está aqui.' }
    // Quem cria conta começa sem mostrar números. Conta antiga mantém o que já tinha escolhido.
    if (!antiga) mudar(() => ({ comparar: false }))
    await criarConta({ apelido: antiga ? '' : nome.trim(), usuario: u, senha }, { ...e, comparar: !!antiga && e.comparar }, visual)
    await chegou()
    return `Pronto, você é @${u}.`
  })
  return (<>
    {!antiga && !entrando && <Seletor rotulo="Conta" valor={novo ? 'criar' : 'entrar'} muda={(v) => mudaNovo(v === 'criar')} opcoes={[['criar', 'Criar conta'], ['entrar', 'Já tenho conta']]} />}
    <form class="pilha" onSubmit={(x) => { x.preventDefault(); if (pode) enviar() }}>
      {cria && !antiga && <label class="campo"><span>Nome</span><input value={nome} maxLength={24} autocomplete="nickname" onInput={(x) => mudaNome(x.currentTarget.value)} /></label>}
      <label class="campo"><span>Usuário</span><input value={usuario} maxLength={21} autocomplete="username" autocapitalize="none" spellcheck={false} onInput={(x) => mudaU(x.currentTarget.value)} /></label>
      {cria && <p class="miudo">{u && !usuarioValido(u) ? 'Use de 3 a 20 letras sem acento, números, ponto ou sublinhado.' : 'É único, e é por ele que seus amigos acham você.'}</p>}
      <label class="campo"><span>Senha</span><input {...({ type: ve ? 'text' : 'password' } as { type: 'password' })} value={senha} maxLength={72} autocomplete={cria ? 'new-password' : 'current-password'} autocapitalize="none" spellcheck={false} onInput={(x) => mudaS(x.currentTarget.value)} /></label>
      <button type="button" class="link" onClick={() => mostra(!ve)}>{ve ? 'Esconder senha' : 'Mostrar senha'}</button>
      {cria && <p class="miudo">Pelo menos 8 caracteres. Anote: sem e-mail na conta, não há como recuperar uma senha esquecida.</p>}
      {cria && <p class="miudo">Seus treinos ficam guardados na conta. Dá para desligar em Ajustes, Conta.</p>}
      <Botao disabled={ocupado || !pode}>{antiga ? 'Salvar usuário e senha' : novo ? 'Criar conta' : 'Entrar'}</Botao>
    </form>
  </>)
}

/** O que sai do celular, dito antes de criar a conta. */
export const OQueSai = () => (
  <details class="miudo"><summary>O que sai do seu celular</summary>
    <p>Seu nome, usuário, foto ou visual, sua sequência, seu recorde, o dia do último treino e os treinos que você decidir enviar. Quem busca vê só nome, usuário e visual. O resto, só os amigos que você aceitou, quem está nos seus grupos e quem recebe um pedido seu.</p>
    <p>Seu histórico, suas cargas e seu plano, para abrir em outro celular. Ninguém além de você vê, e dá para desligar. Se você ligar as notificações, também a hora e o texto de cada aviso.</p>
    <p>Seus amigos só veem carga, repetições e tempo se você ligar a comparação. Peso do corpo, dores e respostas de saúde nunca saem deste aparelho.</p>
    <p>Os dados ficam em um servidor da Supabase nos Estados Unidos. Apagar a conta apaga tudo de lá.</p>
  </details>
)

/** Manda o link que abre o app já no pedido de amizade. */
export async function chamar(usuario: string, avisa: (t: string) => void) {
  const url = linkDe(usuario)
  const text = 'Treina comigo no Awesome Shape. Abra o link para me adicionar:'
  if (navigator.share) return void navigator.share({ text, url }).catch(() => {})
  try { await navigator.clipboard.writeText(`${text}\n${url}`); avisa('Link copiado. Cole em uma conversa.') } catch { avisa(`Seu link: ${url}`) }
}

const Numero = ({ n, children }: { n: number; children: ComponentChildren }) => <div><dt>{children}</dt><dd>{n}</dd></div>

export function Perfil() {
  const e = useEstado()
  const visual = useVisual()
  // Decidido uma vez: criar conta abre a sessão antes de terminar, e o formulário não pode sumir se o usuário já tiver dono.
  const [tinha] = useState(() => ligado && temConta())
  const { turma, aviso, avisa, ocupado, faz } = useTurma(tinha)
  const [editando, edita] = useState(false)
  const { situacao } = useNuvem()
  const usuario = turma?.eu.usuario
  const semConta = ligado && (turma === null || (turma === undefined && !tinha))
  const seguidos = sequencia(e).length
  const treinos = e.log.filter((s) => s.tipo !== 'mobilidade').length
  return (
    <main class="ajustes perfil">
      <h1>Perfil</h1>
      <AbasPerfil atual="perfil" />
      {aviso && <p class="faixa-aviso" role="status">{aviso}</p>}
      <section class="cartao-perfil">
        <Avatar de={{ visual, foto: e.eu.foto }} lado={96} />
        <h2>{e.eu.nome || 'Seu nome'}</h2>
        {usuario && <p>@{usuario}</p>}
        <Botao leve onClick={() => edita(true)}>Editar perfil</Botao>
        <dl class="numeros tres"><Numero n={seguidos}>{seguidos === 1 ? 'dia seguido' : 'dias seguidos'}</Numero><Numero n={e.recorde}>recorde</Numero><Numero n={treinos}>{treinos === 1 ? 'treino' : 'treinos'}</Numero></dl>
      </section>
      {situacao === 'outra' && <OutraConta />}
      {turma && usuario && <section><h2>Chame alguém</h2><p>Quem abrir seu link cai direto no app e só confirma o pedido.</p><Botao onClick={() => void chamar(usuario, avisa)}>Compartilhar meu link</Botao></section>}
      {turma && !usuario && <section><h2>Escolha seu usuário</h2><p>Sua conta ainda é a antiga, presa a este navegador. Com usuário e senha, ela abre em qualquer aparelho, com os mesmos amigos.</p><FormConta antiga faz={faz} ocupado={ocupado} /></section>}
      {semConta && <section><h2>Treine com amigos</h2><p>Crie um usuário para adicionar amigos e disputar em grupo. O app continua funcionando sem conta.</p>{querAvisos() && <p class="faixa-aviso">Permissão dada. Com a conta criada, as notificações ligam sozinhas.</p>}<FormConta faz={faz} ocupado={ocupado} /><OQueSai /></section>}
      <Folha aberta={editando} fechar={() => edita(false)} titulo="Editar perfil"><EditarPerfil turma={turma} pronto={(t) => { edita(false); void (temConta() ? faz(async () => t) : avisa(t)) }} /></Folha>
    </main>
  )
}

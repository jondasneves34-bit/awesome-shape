import { useCallback, useEffect, useState } from 'preact/hooks'
import { EMBLEMAS, mudar, useEstado } from '../estado'
import { aceitar, apagarConta, apagarTreino, carregar, criarConta, desfazer, enviarTreino, mudarApelido, pedir, sequenciaDe, temConta, type Pessoa, type Turma } from '../lib/amigos'
import { ex, incomoda } from '../lib/base'
import { minutosDe, type Dia } from '../lib/plano'
import { dataDe } from '../lib/sequencia'
import { Emblema } from '../ui/Emblema'
import { Fogo } from '../ui/Fogo'
import { Folha } from '../ui/pecas'

const dias = (n: number) => (n === 1 ? '1 dia seguido' : `${n} dias seguidos`)
const separado = (c: string) => `${c.slice(0, 5)}-${c.slice(5)}`

/** Busca a turma e roda as ações, com um aviso pronto quando algo falha. */
function useTurma(busca: boolean) {
  const [turma, muda] = useState<Turma | null>()
  const [aviso, avisa] = useState('')
  const [ocupado, ocupa] = useState(false)
  const faz = useCallback(async (f?: () => Promise<string | void>) => {
    ocupa(true)
    avisa('')
    try {
      const texto = await f?.()
      muda(temConta() ? await carregar() : null)
      if (texto) avisa(texto)
      return true
    } catch (e) {
      // Falha de rede ao baixar a biblioteca vem em inglês.
      avisa(e instanceof TypeError ? 'Não consegui falar com o servidor. Confira a internet e tente de novo.' : (e as Error).message)
      return false
    } finally { ocupa(false) }
  }, [])
  useEffect(() => { if (busca) void faz() }, [busca])
  return { turma, aviso, avisa, ocupado, faz }
}

function Apelido({ valor = '', texto, ocupado, salvar }: { valor?: string; texto: string; ocupado: boolean; salvar: (a: string) => void }) {
  const [apelido, escreve] = useState(valor)
  const limpo = apelido.trim()
  return (
    <form onSubmit={(x) => { x.preventDefault(); salvar(limpo) }}>
      <label class="campo"><span>Apelido</span><input value={apelido} maxLength={24} autocomplete="off" onInput={(x) => escreve(x.currentTarget.value)} /></label>
      <button class="principal" disabled={ocupado || limpo.length < 2}>{texto}</button>
    </form>
  )
}

export function Amigos({ convite = '' }: { convite?: string }) {
  const e = useEstado()
  const hoje = dataDe()
  const { turma, aviso, avisa, ocupado, faz } = useTurma(true)
  const [codigo, digita] = useState(convite)
  const [aberto, abre] = useState<Pessoa | null>(null)
  const [conta, abreConta] = useState(false)

  const chamar = async (eu: Pessoa) => {
    const texto = `Treina comigo no Awesome Shape. Meu código é ${separado(eu.codigo)}`
    const url = `${location.origin}${location.pathname}#/amigos/${eu.codigo}`
    if (navigator.share) return void navigator.share({ text: texto, url }).catch(() => {})
    try { await navigator.clipboard.writeText(`${texto}\n${url}`); avisa('Convite copiado. Cole em uma conversa.') } catch { avisa(`Passe este código: ${separado(eu.codigo)}`) }
  }
  const nomeDe = (id: string) => turma?.amigos.find((p) => p.id === id)?.apelido ?? 'Alguém'

  return (
    <main class="ajustes amigos">
      <a class="volta" href="#/">← Casa</a>
      <h1>Amigos</h1>
      {aviso && <p class="faixa-aviso" role="status">{aviso}</p>}
      {turma === undefined ? (aviso ? <button class="secundario" disabled={ocupado} onClick={() => void faz()}>Tentar de novo</button> : <p>Carregando…</p>) : !turma ? <>
        <section>
          <h2>Crie seu perfil</h2>
          <p>Veja a sequência dos seus amigos e troque treinos com eles. Sem e-mail e sem senha.</p>
          <Apelido texto="Criar perfil" ocupado={ocupado} salvar={(a) => void faz(() => criarConta(a, e))} />
        </section>
        <section>
          <h2>O que sai do seu celular</h2>
          <p>Seu apelido, sua sequência, seu recorde, o dia do último treino e os treinos que você decidir enviar. Só amigos que você aceitou veem isso. Quem recebe um pedido seu vê os mesmos dados antes de aceitar.</p>
          <p>Peso, dores, respostas de saúde e histórico continuam só neste aparelho.</p>
          <p class="miudo">Os dados ficam em um servidor da Supabase nos Estados Unidos. Você pode apagar a conta quando quiser, e tudo sai de lá.</p>
        </section>
      </> : <>
        {turma.pedidos.map((p) => <section key={p.id}><h2>{p.apelido} quer treinar com você</h2><p>{dias(sequenciaDe(p, hoje))}.</p>
          <div class="dupla"><button class="secundario" disabled={ocupado} onClick={() => void faz(() => desfazer(turma.eu.id, p.id))}>Recusar</button><button class="principal" disabled={ocupado} onClick={() => void faz(() => aceitar(turma.eu.id, p.id))}>Aceitar</button></div></section>)}

        {turma.treinos.map(({ id, de, dia }) => {
          const ruins = dia ? dia.itens.filter((i) => incomoda(ex(i.ex), e.perfil!.dores)).map((i) => ex(i.ex).n) : []
          return <section key={id}><h2>{dia?.nome ?? 'Treino que não abre'}</h2>
            {dia ? <><p>{nomeDe(de)} enviou este treino, de {minutosDe(dia.itens)} minutos: {dia.itens.map((i) => ex(i.ex).n).join(', ')}.</p>
              {ruins.length > 0 && <p class="alerta">Pode incomodar onde você sente dor: {ruins.join(', ')}.</p>}
              {e.perfil!.restrito && <p class="alerta">Você poderá salvar depois da liberação do seu médico.</p>}</> : <p>Ele usa exercícios que esta versão do app não tem.</p>}
            <div class="dupla"><button class="secundario" disabled={ocupado} onClick={() => void faz(() => apagarTreino(id))}>Descartar</button>
              {dia && !e.perfil!.restrito && <button class="principal" disabled={ocupado} onClick={() => void faz(async () => { await apagarTreino(id); mudar((s) => ({ meus: [...s.meus, dia] })); return `"${dia.nome}" está em Plano, nos montados por você.` })}>Salvar</button>}</div></section>
        })}

        <section>
          <h2>Seus amigos</h2>
          {turma.amigos.length ? <ul class="linhas">{[...turma.amigos].sort((a, b) => sequenciaDe(b, hoje) - sequenciaDe(a, hoje)).map((p) => { const n = sequenciaDe(p, hoje); return <li key={p.id}><button class="linha amigo" onClick={() => abre(p)}><Fogo dias={n} aceso={p.treinou_em === hoje} /><span><b>{p.apelido}</b>{dias(n)}{p.treinou_em === hoje && ', treinou hoje'}</span></button></li> })}</ul>
            : <p>Ninguém por aqui ainda. Passe seu código ou digite o de alguém.</p>}
        </section>

        <section>
          <h2>Seu código</h2>
          <p class="codigo">{separado(turma.eu.codigo)}</p>
          <button class="secundario" onClick={() => void chamar(turma.eu)}>Convidar alguém</button>
        </section>

        <section>
          <h2>Adicionar pelo código</h2>
          <form onSubmit={(x) => { x.preventDefault(); void faz(async () => (await pedir(codigo)) === 'amigos' ? 'Vocês já são amigos.' : 'Pedido enviado. Falta a pessoa aceitar.').then((ok) => ok && digita('')) }}>
            <label class="campo"><span>Código do amigo</span><input value={codigo} maxLength={16} autocomplete="off" autocapitalize="characters" spellcheck={false} onInput={(x) => digita(x.currentTarget.value)} /></label>
            <button class="principal" disabled={ocupado || !codigo.trim()}>Enviar pedido</button>
          </form>
          {turma.enviados.length > 0 && <ul class="linhas">{turma.enviados.map((x) => <li key={x.para}><span>Pedido de {new Date(x.criada_em).toLocaleDateString('pt-BR')}, sem resposta</span><button class="link" disabled={ocupado} onClick={() => void faz(() => desfazer(turma.eu.id, x.para))}>Cancelar</button></li>)}</ul>}
        </section>
        <button class="link" onClick={() => abreConta(true)}>Minha conta de amigos</button>

        <Folha aberta={!!aberto} fechar={() => abre(null)} titulo={aberto?.apelido ?? ''}>
          {aberto && <><p>{dias(sequenciaDe(aberto, hoje))}. Recorde de {aberto.recorde}.</p>
            <ul class="emblemas">{EMBLEMAS.map((x) => { const tem = x.dias <= aberto.recorde; return <li key={x.dias} class={tem ? 'tem' : ''}><Emblema dias={x.dias} tem={tem} /><b>{x.nome}</b></li> })}</ul>
            <button class="link apagar" onClick={() => { if (confirm(`Desfazer a amizade com ${aberto.apelido}?`)) { abre(null); void faz(() => desfazer(turma.eu.id, aberto.id)) } }}>Desfazer amizade</button></>}
        </Folha>
        <Folha aberta={conta} fechar={() => abreConta(false)} titulo="Minha conta">
          <Apelido valor={turma.eu.apelido} texto="Salvar apelido" ocupado={ocupado} salvar={(a) => { abreConta(false); void faz(async () => { await mudarApelido(turma.eu.id, a); return 'Apelido salvo.' }) }} />
          <p class="miudo">A conta vive neste navegador. Se você limpar os dados dele ou trocar de celular, crie outra e adicione seus amigos de novo.</p>
          <button class="link apagar" onClick={() => { if (confirm('Apagar a conta de amigos? Seu apelido, suas amizades e os treinos enviados somem do servidor. Seus treinos neste aparelho continuam.')) { abreConta(false); void faz(async () => { await apagarConta(); return 'Conta apagada.' }) } }}>Apagar conta de amigos</button>
        </Folha>
      </>}
    </main>
  )
}

/** Lista de amigos para quem enviar um treino. */
export function Enviar({ dia, aberta, fechar }: { dia: Dia; aberta: boolean; fechar: () => void }) {
  const { turma, aviso, ocupado, faz } = useTurma(aberta)
  return (
    <Folha aberta={aberta} fechar={fechar} titulo="Enviar treino">
      {aviso && <p class="faixa-aviso" role="status">{aviso}</p>}
      {turma?.amigos.length ? <><p>Vão o nome, os exercícios, as séries e os descansos. Suas cargas não vão.</p>
        <ul class="linhas">{turma.amigos.map((p) => <li key={p.id}><button class="linha" disabled={ocupado} onClick={() => void faz(async () => { await enviarTreino(p.id, dia); return `Enviado para ${p.apelido}.` })}>{p.apelido}</button></li>)}</ul></>
        : turma === undefined ? !aviso && <p>Carregando…</p> : <><p>Você ainda não tem amigos no app.</p><a class="principal" href="#/amigos">Adicionar amigos</a></>}
    </Folha>
  )
}

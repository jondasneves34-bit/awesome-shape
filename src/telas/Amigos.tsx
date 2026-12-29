import { useEffect, useMemo, useState } from 'preact/hooks'
import { EMBLEMAS, mudar, useEstado } from '../estado'
import { aceitar, apagarTreino, atividade, buscar, convidarGrupo, criarGrupo, desfazer, enviarTreino, mostrarNumeros, pedir, responderGrupo, sequenciaDe, verPessoa, type Cartao, type Grupo, type Pessoa, type Turma } from '../lib/amigos'
import { ex, incomoda } from '../lib/base'
import { minutosDe, type Dia } from '../lib/plano'
import { numerosDe } from '../lib/placar'
import { dataDe, somar } from '../lib/sequencia'
import { motivo, useTurma } from '../lib/turma'
import { Avatar } from '../ui/Avatar'
import { Emblema } from '../ui/Emblema'
import { Placar, Versus } from '../ui/Placar'
import { Botao, curta, Folha } from '../ui/pecas'
import { AbasPerfil, chamar, FormConta, OQueSai } from './Perfil'

const dias = (n: number) => (n === 1 ? '1 dia seguido' : `${n} dias seguidos`)
type Faz = (f?: () => Promise<string | void>) => Promise<boolean>
const pedirA = (usuario: string) => async () => ((await pedir(`@${usuario}`)) === 'amigos' ? 'Vocês agora são amigos.' : 'Pedido enviado. Falta a pessoa aceitar.')

/** Nome e pelo menos dois amigos. */
function NovoGrupo({ amigos, ocupado, criar }: { amigos: Pessoa[]; ocupado: boolean; criar: (nome: string, ids: string[]) => void }) {
  const [nome, escreve] = useState('')
  const [ids, marca] = useState<string[]>([])
  return (
    <form class="pilha" onSubmit={(x) => { x.preventDefault(); criar(nome.trim(), ids) }}>
      <label class="campo"><span>Nome do grupo</span><input value={nome} maxLength={30} autocomplete="off" onInput={(x) => escreve(x.currentTarget.value)} /></label>
      <p>Escolha pelo menos dois amigos. Cada um recebe um convite e decide se entra.</p>
      <div class="lista-marca">{amigos.map((p) => <label key={p.id} class="marca"><input type="checkbox" checked={ids.includes(p.id)} onChange={() => marca(ids.includes(p.id) ? ids.filter((o) => o !== p.id) : [...ids, p.id])} />{p.apelido}</label>)}</div>
      <Botao disabled={ocupado || nome.trim().length < 2 || ids.length < 2}>Criar grupo</Botao>
    </form>
  )
}

/** Busca por nome ou usuário, com o resultado aparecendo enquanto digita. */
function Adicionar({ turma, faz, ocupado, avisa }: { turma: Turma; faz: Faz; ocupado: boolean; avisa: (t: string) => void }) {
  const [termo, digita] = useState('')
  const [lista, muda] = useState<Cartao[] | null>(null)
  const [erro, falha] = useState('')
  const [pedidos, soma] = useState<string[]>([])
  const t = termo.trim().replace(/^@/, '')
  useEffect(() => {
    muda(null)
    falha('')
    if (t.length < 2) return
    let vivo = true
    const espera = setTimeout(() => void buscar(t).then((l) => { if (vivo) muda(l) }).catch((e) => { if (vivo) falha(motivo(e)) }), 300)
    return () => { vivo = false; clearTimeout(espera) }
  }, [t])
  return (
    <div class="pilha">
      <label class="campo"><span>Nome ou usuário</span><input type="search" value={termo} maxLength={24} autocomplete="off" autocapitalize="none" spellcheck={false} onInput={(x) => digita(x.currentTarget.value)} /></label>
      <div aria-live="polite">
        {erro ? <p>{erro}</p> : t.length < 2 ? <p class="miudo">Digite pelo menos duas letras.</p> : !lista ? <p class="miudo">Buscando…</p> : !lista.length ? <p>Ninguém com "{t}". Confira o usuário ou mande seu link.</p>
          : <ul class="linhas">{lista.map((p) => <li key={p.id} class="pessoa"><Avatar de={p} /><span><b>{p.apelido}</b>@{p.usuario}</span>
            {p.relacao === 'amigos' ? <em>Amigos</em> : p.relacao === 'enviado' || pedidos.includes(p.id) ? <em>Enviado</em>
              : <button class="pilula" disabled={ocupado} aria-label={`${p.relacao === 'recebido' ? 'Aceitar' : 'Adicionar'} ${p.apelido}`} onClick={() => void faz(pedirA(p.usuario!)).then((ok) => ok && soma([...pedidos, p.id]))}>{p.relacao === 'recebido' ? 'Aceitar' : 'Adicionar'}</button>}</li>)}</ul>}
      </div>
      {turma.eu.usuario && <Botao leve onClick={() => void chamar(turma.eu.usuario!, avisa)}>Compartilhar meu link</Botao>}
      {turma.enviados.length > 0 && <details><summary>{turma.enviados.length} {turma.enviados.length === 1 ? 'pedido' : 'pedidos'} sem resposta</summary><ul class="linhas">{turma.enviados.map((x) => <li key={x.para}><span>Enviado em {new Date(x.criada_em).toLocaleDateString('pt-BR')}</span><button class="link" disabled={ocupado} onClick={() => void faz(() => desfazer(turma.eu.id, x.para))}>Cancelar</button></li>)}</ul></details>}
    </div>
  )
}

/** Quem abre o link cai aqui: falta só confirmar. Sem conta, cria uma antes, na mesma tela. */
export function Convite({ chave }: { chave: string }) {
  const { turma, aviso, ocupado, faz } = useTurma(true)
  const [p, muda] = useState<Cartao | null | undefined>(undefined)
  const [erro, falha] = useState('')
  const nome = chave.startsWith('@') ? chave : 'Alguém'
  const eu = turma?.eu.id
  useEffect(() => {
    if (!eu) return
    falha('')
    verPessoa(chave).then(muda).catch((e) => falha(motivo(e)))
  }, [eu, turma, chave])
  return (
    <main class="ajustes amigos">
      <a class="volta" href="#/amigos">← Amigos</a>
      <h1>Convite de amizade</h1>
      {(erro || aviso) && <p class="faixa-aviso" role="status">{erro || aviso}</p>}
      {turma === undefined ? (aviso ? <Botao leve disabled={ocupado} onClick={() => void faz()}>Tentar de novo</Botao> : <p>Carregando…</p>)
        : !turma ? <section><h2>{nome} quer treinar com você</h2><p>Crie sua conta ou entre. Depois é só confirmar.</p><FormConta faz={faz} ocupado={ocupado} /><OQueSai /></section>
        : p === undefined ? !erro && <p>Carregando…</p>
        : p === null ? <section><h2>Pessoa não encontrada</h2><p>Ela pode ter mudado de usuário ou apagado a conta. Peça um link novo.</p><Botao leve href="#/amigos">Ver amigos</Botao></section>
        : <section class="cartao-perfil"><Avatar de={p} lado={96} /><h2>{p.apelido}</h2>{p.usuario && <p>@{p.usuario}</p>}
          {p.relacao === 'eu' ? <p>Este convite é seu. Mande o link para outra pessoa.</p>
            : p.relacao === 'amigos' ? <><p>Vocês já são amigos.</p><Botao href="#/amigos">Ver amigos</Botao></>
            : p.relacao === 'enviado' ? <><p>Pedido enviado. Falta {p.apelido} aceitar.</p><Botao leve href="#/amigos">Ver amigos</Botao></>
            : <Botao disabled={ocupado} onClick={() => void faz(async () => ((await pedir(chave)) === 'amigos' ? 'Vocês agora são amigos.' : undefined))}>{p.relacao === 'recebido' ? 'Aceitar amizade' : 'Enviar pedido de amizade'}</Botao>}</section>}
    </main>
  )
}

export function Amigos() {
  const e = useEstado()
  const hoje = dataDe()
  const { turma, aviso, avisa, ocupado, faz } = useTurma(true)
  const [aberto, abre] = useState<Pessoa | null>(null)
  const [adicionando, adiciona] = useState(false)
  const [criando, cria] = useState(false)
  const [chamando, chama] = useState<Grupo | null>(null)
  const meus = useMemo(() => (e.comparar ? numerosDe(e, hoje) : null), [e.log, e.comparar, hoje])
  const novidades = useMemo(() => (turma ? atividade(turma, hoje) : []), [turma, hoje])
  const comparar = (eu: string) => void faz(async () => { await mostrarNumeros(eu, e, true); return 'Comparação ligada. Dá para desligar em Ajustes.' })
  const nomeDe = (id: string) => turma?.amigos.find((p) => p.id === id)?.apelido ?? 'Alguém'
  const quando = (d: string) => (d === hoje ? 'hoje' : d === somar(hoje, -1) ? 'ontem' : curta(d))

  return (
    <main class="ajustes amigos">
      <h1>Amigos</h1>
      <AbasPerfil atual="amigos" />
      {aviso && !adicionando && <p class="faixa-aviso" role="status">{aviso}</p>}
      {turma === undefined ? (aviso ? <Botao leve disabled={ocupado} onClick={() => void faz()}>Tentar de novo</Botao> : <p>Carregando…</p>) : !turma ? (
        <section><h2>Treine com amigos</h2><p>Veja a sequência de cada um, troque treinos e dispute em grupo.</p><FormConta faz={faz} ocupado={ocupado} /><OQueSai /></section>
      ) : <>
        {!turma.eu.usuario && <section><h2>Escolha seu usuário</h2><p>Falta isto para acharem você na busca e para sua conta abrir em outro aparelho.</p><FormConta antiga faz={faz} ocupado={ocupado} /></section>}
        <Botao onClick={() => { avisa(''); adiciona(true) }}>Adicionar amigo</Botao>

        {turma.pedidos.map((p) => <section key={p.id}><div class="pessoa"><Avatar de={p} lado={52} /><div><h2>{p.apelido}</h2><p>Quer treinar com você. {dias(sequenciaDe(p, hoje))}.</p></div></div>
          <div class="dupla"><Botao leve disabled={ocupado} onClick={() => void faz(() => desfazer(turma.eu.id, p.id))}>Recusar</Botao><Botao disabled={ocupado} onClick={() => void faz(() => aceitar(turma.eu.id, p.id))}>Aceitar</Botao></div></section>)}

        {turma.treinos.map(({ id, de, dia }) => {
          const ruins = dia ? dia.itens.filter((i) => incomoda(ex(i.ex), e.perfil!.dores)).map((i) => ex(i.ex).n) : []
          return <section key={id}><h2>{dia?.nome ?? 'Treino que não abre'}</h2>
            {dia ? <><p>{nomeDe(de)} enviou este treino, de {minutosDe(dia.itens)} minutos: {dia.itens.map((i) => ex(i.ex).n).join(', ')}.</p>
              {ruins.length > 0 && <p class="alerta">Pode incomodar onde você sente dor: {ruins.join(', ')}.</p>}
              {e.perfil!.restrito && <p class="alerta">Você poderá salvar depois da liberação do seu médico.</p>}</> : <p>Ele usa exercícios que esta versão do app não tem.</p>}
            <div class="dupla"><Botao leve disabled={ocupado} onClick={() => void faz(() => apagarTreino(id))}>Descartar</Botao>
              {dia && !e.perfil!.restrito && <Botao disabled={ocupado} onClick={() => void faz(async () => { await apagarTreino(id); mudar((s) => ({ meus: [...s.meus, dia] })); return `"${dia.nome}" está em Plano, nos montados por você.` })}>Salvar</Botao>}</div></section>
        })}
        {turma.grupos?.filter((g) => !g.aceito).map((g) => <section key={g.id}><h2>Convite: {g.nome}</h2><p>{g.convidado_por ?? 'Alguém'} chamou você para este grupo, com {g.total} {g.total === 1 ? 'pessoa' : 'pessoas'} até agora. Quem está nele vê seu perfil, sua sequência e, se você ligar a comparação, seus números.</p>
          <div class="dupla"><Botao leve disabled={ocupado} onClick={() => void faz(() => responderGrupo(g.id, false))}>Recusar</Botao><Botao disabled={ocupado} onClick={() => void faz(() => responderGrupo(g.id, true))}>Entrar</Botao></div></section>)}

        {turma.amigos.length > 0 && <section>
          <h2>Atividade</h2>
          {novidades.length ? <ul class="linhas atividade">{novidades.slice(0, 6).map((n) => <li key={n.quem.id} class="pessoa"><Avatar de={n.quem} lado={40} /><span><b>{n.quem.apelido}</b>{n.texto}</span><em>{quando(n.d)}</em></li>)}</ul> : <p>Ninguém treinou nas últimas duas semanas. Que tal puxar a fila?</p>}
        </section>}

        <section>
          <h2>Seus amigos</h2>
          {turma.amigos.length ? <ul class="linhas">{[...turma.amigos].sort((a, b) => sequenciaDe(b, hoje) - sequenciaDe(a, hoje)).map((p) => { const n = sequenciaDe(p, hoje); return <li key={p.id}><button class="linha pessoa" onClick={() => abre(p)}><Avatar de={p} /><span><b>{p.apelido}</b>{dias(n)}{p.treinou_em === hoje && ', treinou hoje'}</span></button></li> })}</ul>
            : <p>Ninguém por aqui ainda. Busque pelo usuário ou mande seu link.</p>}
        </section>

        {turma.grupos && <>
          {turma.grupos.filter((g) => g.aceito).map((g) => <section key={g.id}><h2>{g.nome}</h2>
            <Placar membros={g.membros.map((m) => (m.id === turma.eu.id ? { ...m, numeros: meus } : m))} eu={turma.eu.id} hoje={hoje} />
            {!e.comparar && <><p>Para pontuar e ver os pontos dos outros, ligue a comparação. Amigos e grupos passam a ver dias, carga, repetições, tempo e recordes. Peso do corpo e saúde, nunca.</p><Botao leve disabled={ocupado} onClick={() => comparar(turma.eu.id)}>Ligar comparação</Botao></>}
            {g.pendentes > 0 && <p class="miudo">{g.pendentes} {g.pendentes === 1 ? 'convite' : 'convites'} sem resposta.</p>}
            <div class="dupla"><button class="link" disabled={ocupado} onClick={() => chama(g)}>Chamar alguém</button><button class="link" disabled={ocupado} onClick={() => { if (confirm(`Sair de "${g.nome}"?`)) void faz(() => responderGrupo(g.id, false)) }}>Sair do grupo</button></div></section>)}
          <section>
            <h2>Novo grupo</h2>
            {turma.amigos.length < 2 ? <p>Com dois amigos aqui, você cria um grupo com tabela de líderes.</p> : <><p>Três ou mais amigos na mesma tabela de líderes.</p><Botao leve onClick={() => cria(true)}>Criar um grupo</Botao></>}
          </section>
        </>}

        <Folha aberta={adicionando} fechar={() => adiciona(false)} titulo="Adicionar amigo">{aviso && <p class="faixa-aviso" role="status">{aviso}</p>}<Adicionar turma={turma} faz={faz} ocupado={ocupado} avisa={avisa} /></Folha>
        <Folha aberta={!!aberto} fechar={() => abre(null)} titulo={aberto?.apelido ?? ''}>
          {aberto && <><div class="pessoa"><Avatar de={aberto} lado={64} /><p>{aberto.usuario && <>@{aberto.usuario}<br /></>}{dias(sequenciaDe(aberto, hoje))}. Recorde de {aberto.recorde}.</p></div>
            {turma.grupos && (!meus ? <><p>Ligue a comparação para ver vocês dois lado a lado. Seus amigos passam a ver dias, carga, repetições, tempo e recordes.</p><Botao leve disabled={ocupado} onClick={() => comparar(turma.eu.id)}>Ligar comparação</Botao></> : !turma.numeros[aberto.id] ? <p>{aberto.apelido} ainda não ligou a comparação de números.</p> : <Versus amigo={aberto} eu={turma.eu} meus={meus} dele={turma.numeros[aberto.id]} hoje={hoje} />)}
            <h3>Emblemas</h3>
            <ul class="emblemas">{EMBLEMAS.map((x) => { const tem = x.dias <= aberto.recorde; return <li key={x.dias} class={tem ? 'tem' : ''}><Emblema dias={x.dias} tem={tem} /><b>{x.nome}</b></li> })}</ul>
            <button class="link apagar" onClick={() => { if (confirm(`Desfazer a amizade com ${aberto.apelido}?`)) { abre(null); void faz(() => desfazer(turma.eu.id, aberto.id)) } }}>Desfazer amizade</button></>}
        </Folha>
        <Folha aberta={criando} fechar={() => cria(false)} titulo="Novo grupo"><NovoGrupo amigos={turma.amigos} ocupado={ocupado} criar={(nome, ids) => { cria(false); void faz(async () => { await criarGrupo(nome, ids); return 'Grupo criado. Falta cada um aceitar o convite.' }) }} /></Folha>
        <Folha aberta={!!chamando} fechar={() => chama(null)} titulo="Chamar para o grupo">
          {chamando && (() => { const fora = turma.amigos.filter((p) => !chamando.membros.some((m) => m.id === p.id)); return fora.length ? <ul class="linhas">{fora.map((p) => <li key={p.id}><button class="linha" onClick={() => { chama(null); void faz(async () => { await convidarGrupo(chamando.id, p.id); return `Convite enviado para ${p.apelido}.` }) }}>{p.apelido}</button></li>)}</ul> : <p>Todos os seus amigos já estão neste grupo.</p> })()}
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
        : turma === undefined ? !aviso && <p>Carregando…</p> : <><p>Você ainda não tem amigos no app.</p><Botao href="#/amigos">Adicionar amigos</Botao></>}
    </Folha>
  )
}

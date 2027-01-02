import { render } from 'preact'
import { useEffect, useRef, useState } from 'preact/hooks'
import { abrirDia, estado, useEstado } from './estado'
import { ligado, pendencias } from './lib/amigos'
import { abrir, manter } from './lib/nuvem'
import { guardarOffline } from './lib/offline'
import { AQUECE, mobilidade } from './lib/plano'
import { POSE } from './ui/Boneco'
import { Perfil } from './telas/Perfil'
import { Avatar, useVisual } from './ui/Avatar'
import { ir, useRota } from './ui/pecas'
import { Vitruviano } from './ui/Vitruviano'
import { Alvo, Lente, Vidro } from './vidro/Vidro'
import { Ajustes } from './telas/Ajustes'
import { Amigos, Convite } from './telas/Amigos'
import { Entenda } from './telas/Entenda'
import { Entrada } from './telas/Entrada'
import { Detalhe, Exercicios } from './telas/Exercicios'
import { Ficha } from './telas/Ficha'
import { Fotos } from './telas/Fotos'
import { EditarSessao, Historico } from './telas/Historico'
import { Casa } from './telas/Casa'
import { Comecar } from './telas/Comecar'
import { Compartilhar } from './telas/Compartilhar'
import { EditarDia, Plano } from './telas/Plano'
import { Estatistica } from './telas/Estatistica'
import { Treino } from './telas/Treino'
import './estilo.css'

const ABAS: [string, string, string][] = [
  ['/', 'Casa', 'M4 11l8-7 8 7M6 10v10h12V10'],
  ['/plano', 'Plano', 'M4 6h16M4 12h16M4 18h10'],
  ['/comecar', 'Começar', 'M8 5.2v13.6L19 12z'],
  ['/estatistica', 'Estatística', 'M5 21V12M12 21V4M19 21V9'],
  ['/exercicios', 'Exercícios', ''],
]

const CONVITE = 'awesome-shape-convite'
const DE_CONVITE = /^\/amigos?\/[^/]+$/
/** Entrada para a área Perfil, no alto das abas. O ponto avisa que há algo à espera. */
function BotaoPerfil() {
  const { eu } = useEstado()
  const visual = useVisual()
  const [n, conta] = useState(0)
  useEffect(() => { let vivo = true; if (ligado) void pendencias().then((x) => { if (vivo) conta(x) }); return () => { vivo = false } }, [])
  return <a class="botao-perfil" href={n ? '#/amigos' : '#/perfil'} aria-label={n ? `Perfil, ${n} ${n === 1 ? 'novidade' : 'novidades'}` : 'Perfil'}><Avatar de={{ visual, foto: eu.foto }} lado={40} />{n > 0 && <i />}</a>
}

function App() {
  const e = useEstado()
  const rota = useRota()
  const [usadas, conta] = useState(abrirDia)
  const [, vira] = useState(0)
  // O app pode ficar aberto de um dia para o outro.
  useEffect(() => {
    const o = () => { if (document.visibilityState === 'visible') { const n = abrirDia(); if (n) conta(n); vira((x) => x + 1); void manter(true) } else void manter() }
    document.addEventListener('visibilitychange', o)
    return () => document.removeEventListener('visibilitychange', o)
  }, [])

  useEffect(() => {
    if (!e.perfil) return
    const ids = [...e.plano, ...e.meus, ...Object.values(e.agenda), { itens: [{ ex: POSE }] }, mobilidade(0), mobilidade(1), mobilidade(2)].flatMap((d) => d.itens.map((i) => i.ex))
    const t = setTimeout(() => void guardarOffline([...ids, ...e.plano.flatMap((d) => AQUECE[d.cor])], e.perfil!.sexo), 4000)
    return () => clearTimeout(t)
  }, [e.plano, e.meus, e.agenda, e.perfil?.sexo])

  useEffect(() => {
    document.documentElement.dataset.tema = e.tema
    // O vidro relê as cores quando este atributo muda.
    document.documentElement.dataset.theme = e.tema
    // A barra do celular segue a escolha feita no app, não só a do sistema.
    document.querySelectorAll<HTMLMetaElement>('meta[name=theme-color]').forEach((m, i) => { m.content = (e.tema === 'auto' ? i === 1 : e.tema === 'escuro') ? '#0e1115' : '#f3f4f6' })
  }, [e.tema])

  // Mantém a conta em dia: histórico, sequência que os amigos veem e avisos. Quem não criou conta não envia nada.
  useEffect(abrir, [])
  useEffect(() => { const t = setTimeout(() => void manter(), 1500); return () => clearTimeout(t) }, [e])

  // Convite aberto por quem ainda não respondeu as perguntas: espera a pessoa chegar na Casa.
  if (!e.perfil && DE_CONVITE.test(rota)) localStorage.setItem(CONVITE, rota)
  useEffect(() => {
    const c = localStorage.getItem(CONVITE)
    if (!c || !e.perfil || (rota !== '/' && rota !== c)) return
    localStorage.removeItem(CONVITE)
    if (rota === '/') ir(c)
  }, [rota, !!e.perfil])

  const [, base, id, sub] = rota.split('/')
  const antes = useRef(-1)
  if (!e.perfil || base === 'perguntas' || (e.perfil.conferir && !e.ativa)) return <Entrada key={e.perfil?.conferir ? 'conferir' : 'tudo'} />
  if (base === 'treino') return <Treino />
  if (base === 'ex' && sub === 'entenda') return <Entenda key={id} id={id} />
  const aba = base === 'ex' ? '/exercicios' : base === 'meus' ? '/plano' : ['historico', 'fotos', 'compartilhar'].includes(base) ? '/estatistica' : base === 'importar' ? '/' : `/${base}`
  // A tela nova entra do lado da aba tocada. Antes de desenhar, para o primeiro quadro já sair certo.
  const lugar = ABAS.findIndex(([r]) => r === aba)
  if (lugar !== antes.current) {
    document.documentElement.style.setProperty('--lado', antes.current < 0 ? '0' : String(Math.sign(lugar - antes.current)))
    antes.current = lugar
  }
  return (<>
    {!id && ['/', '/plano', '/comecar', '/estatistica', '/exercicios'].includes(aba) && ABAS.some(([r]) => r === rota) && <BotaoPerfil />}
    {base === 'plano' && id ? <EditarDia lista="plano" i={Number(id)} /> : base === 'meus' ? <EditarDia lista="meus" i={Number(id)} />
      : base === 'plano' ? <Plano /> : base === 'exercicios' ? <Exercicios /> : base === 'ex' ? <Detalhe key={id} id={id} />
      : base === 'estatistica' ? <Estatistica /> : base === 'historico' ? (id ? <EditarSessao key={id} i={id === 'novo' ? null : Number(id)} /> : <Historico />) : base === 'fotos' ? <Fotos /> : base === 'compartilhar' ? <Compartilhar key={id} i={Number(id)} /> : base === 'ajustes' ? <Ajustes key={id} grupo={id} /> : base === 'perfil' ? <Perfil /> : ligado && DE_CONVITE.test(rota) ? <Convite key={rota} chave={base === 'amigo' ? `@${id.toLowerCase()}` : id} /> : base === 'amigos' && ligado ? <Amigos /> : base === 'importar' ? <Ficha /> : base === 'comecar' ? <Comecar /> : <Casa usadas={usadas} />}
    <nav class="abas" aria-label="Principal" data-glass-host="">
      <Vidro barra />
      <Lente barra valor={aba} />
      {ABAS.map(([r, n, d]) => <a key={r} href={`#${r}`} class={r === '/comecar' ? 'centro' : undefined} aria-label={n} aria-current={aba === r ? 'page' : undefined}>
        <Alvo marcado={aba === r}><span class="icone">{d ? <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d={d} /></svg> : <Vitruviano key={e.perfil!.sexo} sexo={e.perfil!.sexo} />}</span><span>{n}</span></Alvo>
      </a>)}
    </nav>
  </>)
}

// O app sempre abre pelo topo, onde ficam o nome e o dia.
history.scrollRestoration = 'manual'
render(<App />, document.getElementById('app')!)
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  const sw = navigator.serviceWorker
  // Toque em uma notificação com o app já aberto.
  sw.addEventListener('message', (e) => { if (typeof e.data?.rota === 'string') ir(e.data.rota) })
  // A versão nova baixa e espera. Ao assumir, ela apaga os arquivos da antiga: só recebe a vez quando recarregar não perde nada.
  // Fora das abas principais há rascunhos que só existem na tela (importar ficha, editar treino, perguntas).
  const livre = () => {
    const { perfil, ativa } = estado()
    return document.visibilityState === 'visible' && !!perfil && !perfil.conferir && !ativa && ABAS.some(([r]) => r === (location.hash.slice(1) || '/')) && !document.querySelector('dialog[open]') && !document.activeElement?.matches('input, textarea, select')
  }
  let reg: ServiceWorkerRegistration | undefined
  let trocou = false
  const atualizar = () => {
    if (!livre()) return
    if (trocou) location.reload()
    else if (sw.controller) reg?.waiting?.postMessage('assumir')
  }
  // Na primeira visita não há versão antiga para trocar.
  let tinha = !!sw.controller
  sw.addEventListener('controllerchange', () => { trocou = tinha; tinha = true; atualizar() })
  addEventListener('hashchange', atualizar)
  // O foco só chega ao próximo campo depois deste evento.
  document.addEventListener('focusout', () => setTimeout(atualizar))
  // O app instalado passa dias em segundo plano sem recarregar. Ao voltar, procura versão nova.
  document.addEventListener('visibilitychange', () => {
    atualizar()
    if (document.visibilityState === 'visible' && !estado().ativa) void reg?.update().catch(() => {})
  })
  // Falha quando a página recarrega no meio ou não há rede. A próxima abertura tenta de novo.
  sw.register(`${import.meta.env.BASE_URL}sw.js`).then((r) => {
    reg = r
    const seguir = () => { const novo = r.installing; novo?.addEventListener('statechange', () => { if (novo.state === 'installed') atualizar() }) }
    r.addEventListener('updatefound', seguir)
    seguir()
    atualizar()
  }).catch(() => {})
}

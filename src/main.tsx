import { render } from 'preact'
import { useEffect, useRef, useState } from 'preact/hooks'
import { abrirDia, estado, useEstado } from './estado'
import { ligado, publicar } from './lib/amigos'
import { guardarOffline } from './lib/offline'
import { AQUECE, mobilidade } from './lib/plano'
import { POSE } from './ui/Boneco'
import { useRota } from './ui/pecas'
import { Vitruviano } from './ui/Vitruviano'
import { Alvo, Lente, Vidro } from './vidro/Vidro'
import { Ajustes } from './telas/Ajustes'
import { Amigos } from './telas/Amigos'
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

function App() {
  const e = useEstado()
  const rota = useRota()
  const [usadas, conta] = useState(abrirDia)
  const [, vira] = useState(0)
  // O app pode ficar aberto de um dia para o outro.
  useEffect(() => {
    const o = () => { if (document.visibilityState === 'visible') { const n = abrirDia(); if (n) conta(n); vira((x) => x + 1) } }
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

  // Mantém em dia a sequência que os amigos veem. Quem não criou conta não envia nada.
  useEffect(() => void publicar(e).catch(() => {}), [e.log, e.seguros, e.presilhas, e.recorde, e.comparar])

  const [, base, id, sub] = rota.split('/')
  const antes = useRef(-1)
  if (!e.perfil || base === 'perguntas') return <Entrada />
  if (base === 'treino') return <Treino />
  if (base === 'ex' && sub === 'entenda') return <Entenda key={id} id={id} />
  const aba = base === 'ex' ? '/exercicios' : base === 'meus' ? '/plano' : ['ajustes', 'historico', 'fotos', 'compartilhar'].includes(base) ? '/estatistica' : ['amigos', 'importar'].includes(base) ? '/' : `/${base}`
  // A tela nova entra do lado da aba tocada. Antes de desenhar, para o primeiro quadro já sair certo.
  const lugar = ABAS.findIndex(([r]) => r === aba)
  if (lugar !== antes.current) {
    document.documentElement.style.setProperty('--lado', antes.current < 0 ? '0' : String(Math.sign(lugar - antes.current)))
    antes.current = lugar
  }
  return (<>
    {base === 'plano' && id ? <EditarDia lista="plano" i={Number(id)} /> : base === 'meus' ? <EditarDia lista="meus" i={Number(id)} />
      : base === 'plano' ? <Plano /> : base === 'exercicios' ? <Exercicios /> : base === 'ex' ? <Detalhe key={id} id={id} />
      : base === 'estatistica' ? <Estatistica /> : base === 'historico' ? (id ? <EditarSessao key={id} i={id === 'novo' ? null : Number(id)} /> : <Historico />) : base === 'fotos' ? <Fotos /> : base === 'compartilhar' ? <Compartilhar key={id} i={Number(id)} /> : base === 'ajustes' ? <Ajustes /> : base === 'amigos' && ligado ? <Amigos key={id} convite={id} /> : base === 'importar' ? <Ficha /> : base === 'comecar' ? <Comecar /> : <Casa usadas={usadas} />}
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
  // Na primeira visita não há versão antiga para trocar.
  if (sw.controller) sw.addEventListener('controllerchange', () => { if (!estado().ativa) location.reload() })
  // Falha quando a página recarrega no meio ou não há rede. A próxima abertura tenta de novo.
  sw.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {})
}

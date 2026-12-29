import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import gsap from 'gsap'
import { concluir, contar, desde, estado, mudar, mudarAtiva, pausar, registrarDor, retomar, treinado, useEstado, type Fim } from '../estado'
import { comCarga, DORES, ex, incomoda, porTempo, type Dor } from '../lib/base'
import { cargaLeve, depois, montarBarra, quebra, rampa, recordesDe } from '../lib/treino'
import { equivalentes, prescrever, type Cor, type Item } from '../lib/plano'
import { passo, type Serie } from '../lib/progresso'
import { dataDe } from '../lib/sequencia'
import { Corpo } from '../ui/Corpo'
import { EditaSerie, Esforco, textoRecorde, textoSerie } from '../ui/Serie'
import { Confete } from '../ui/Confete'
import { Botao, apito, Barra, calmo, faixa, Folha, ir, kg, ligarSom, Passo, relogio, useFalta } from '../ui/pecas'
import { anilhasDe } from './Casa'

/** Séries leves e anilhas de cada lado para chegar ao peso. */
function Preparar({ id, alvo }: { id: string; alvo: number }) {
  const { ferro } = useEstado()
  const [feito, marca] = useState<number[]>([])
  const barra = ex(id).eq.includes('barra')
  const lado = (k: number) => { const m = montarBarra(k, ferro); return m.lado.length ? `${m.lado.map((n) => String(n).replace('.', ',')).join(' + ')} de cada lado` : 'só a barra' }
  const m = montarBarra(alvo, ferro)
  const leves = rampa(alvo, barra ? ferro.barra : 0)
  return (<>
    {barra && <>
      <div class="fichas" role="group" aria-label="Peso da barra">{[20, 15, 10, 8].map((b) => <button key={b} aria-pressed={ferro.barra === b} onClick={() => mudar((e) => ({ ferro: { ...e.ferro, barra: b } }))}>Barra de {b} kg</button>)}</div>
      <p class="grande"><b>{kg(alvo)}</b>: {alvo < ferro.barra ? `menos que a barra vazia, que pesa ${kg(ferro.barra)}` : lado(alvo)}.</p>
      {m.total !== alvo && alvo > ferro.barra && <p class="alerta">Com as suas anilhas, o mais perto é {kg(m.total)}.</p>}
    </>}
    {leves.length > 0 ? <>
      <h3>Aquecimento</h3>
      <div class="lista-marca">{leves.map(([r, k], i) => <label key={i} class="marca"><input type="checkbox" checked={feito.includes(i)} onChange={() => marca(feito.includes(i) ? feito.filter((x) => x !== i) : [...feito, i])} />{r} × {kg(k)}{barra ? `, ${lado(k)}` : ''}</label>)}</div>
      <p class="miudo">Não contam como séries do treino.</p>
    </> : <p>Este peso é leve o bastante para começar direto.</p>}
    {barra && <a class="link" href="#/ajustes/treino">Mudar as anilhas que eu tenho</a>}
  </>)
}

/** Músculo em destaque sobre cada fundo. */
const DESTAQUE: Record<Cor, string> = { vermelha: '#ffd21f', azul: '#ffd21f', amarela: '#c81e1e', verde: '#ffd21f', branca: '#1c5fc4' }

export function Treino() {
  const e = useEstado()
  const [fim, mudaFim] = useState<Fim | null>(null)
  // Mantém a tela acesa durante o treino.
  useEffect(() => {
    let trava: WakeLockSentinel | undefined
    const pede = () => { if (document.visibilityState === 'visible') navigator.wakeLock?.request('screen').then((t) => (trava = t), () => {}) }
    pede()
    document.addEventListener('visibilitychange', pede)
    return () => { document.removeEventListener('visibilitychange', pede); void trava?.release() }
  }, [])
  // Fora desta tela o cronômetro para.
  useLayoutEffect(() => { retomar(); return () => { if (estado().ativa) pausar() } }, [])
  if (fim) return <Final fim={fim} />
  if (!e.ativa) { ir('/'); return null }
  const acabar = () => { const f = concluir(); if (f) mudaFim(f); else ir('/') }
  if (!e.vista && e.ativa.tipo !== 'mobilidade') return <EscolheVista cor={e.ativa.dia.cor} />
  if (e.ativa.aquece.length) return <Aquecer lista={e.ativa.aquece} cor={e.ativa.dia.cor} />
  return <Series acabar={acabar} />
}

export const VISTAS = [['um', 'Um por vez', 'Só o exercício do momento, com a demonstração em 3D'], ['lista', 'Lista inteira', 'Todos os exercícios na tela, e o do momento aberto']] as const
/** Aparece só no primeiro treino. O cronômetro começa depois da escolha. */
function EscolheVista({ cor }: { cor: Cor }) {
  const escolher = (vista: 'um' | 'lista') => { mudar(() => ({ vista })); mudarAtiva(() => ({ marca: Date.now() })) }
  return (
    <main class={`treino escolhe-vista ${cor}`}>
      <section class="painel">
        <h1>Como você quer ver o treino?</h1>
        <div class="opcoes">{VISTAS.map(([v, n, d]) => <button key={v} onClick={() => escolher(v)}>
          <svg viewBox="0 0 48 64" aria-hidden="true">{v === 'um' ? <><rect x="4" y="4" width="40" height="34" rx="5" /><rect x="4" y="44" width="40" height="16" rx="5" class="forte" /></> : <><rect x="4" y="4" width="40" height="8" rx="4" /><rect x="4" y="17" width="40" height="22" rx="5" class="forte" /><rect x="4" y="44" width="40" height="7" rx="3.5" /><rect x="4" y="55" width="40" height="7" rx="3.5" /></>}</svg>
          <b>{n}</b><span>{d}</span></button>)}</div>
        <p class="miudo">Nas duas você marca as séries do mesmo jeito. Dá para trocar quando quiser em Ajustes, Treino.</p>
      </section>
    </main>
  )
}

/** Tempo de treino desde o play. */
function Tempo() {
  const { ativa } = useEstado()
  const [, bate] = useState(0)
  useEffect(() => { const t = setInterval(() => bate((n) => n + 1), 1000); return () => clearInterval(t) }, [])
  const s = ativa ? treinado(ativa) + desde(ativa) : 0
  return <b class="tempo" role="timer" aria-label="Tempo de treino">{relogio(s)}</b>
}

/** Contagem de tempo com pausa. Avisa com som e vibração no fim. */
function Cronometro({ seg, rotulo, fim }: { seg: number; rotulo: string; fim: (feitos: number) => void }) {
  const [ate, mudaAte] = useState(0)
  const [resta, mudaResta] = useState(seg)
  const falta = useFalta(ate, () => { apito(); fim(seg) })
  const agora = ate ? falta : resta
  return (<>
    <p class="numero" role="timer" aria-label={`${agora} segundos`}>{relogio(agora)}</p>
    <Botao onClick={() => { ligarSom(); if (ate) { mudaResta(falta); mudaAte(0) } else mudaAte(Date.now() + resta * 1000) }}>{ate ? 'Pausar' : resta < seg ? 'Continuar' : rotulo}</Botao>
    {(ate > 0 || resta < seg) && <Botao leve onClick={() => fim(seg - agora)}>Parar em {faixa(seg - agora, seg - agora, true)}</Botao>}
  </>)
}

function Aquecer({ lista, cor }: { lista: string[]; cor: Cor }) {
  const { perfil } = useEstado()
  const e = ex(lista[0])
  const segue = () => mudarAtiva((a) => ({ aquece: a.aquece.slice(1), antes: a.antes + desde(a), marca: Date.now() }))
  return (
    <main class={`treino ${cor}`}>
      <header><button class="topo" onClick={() => ir('/')}>Sair</button><span><Tempo />Aquecimento</span><button class="topo" onClick={() => mudarAtiva((a) => ({ aquece: [], antes: a.antes + desde(a), marca: Date.now() }))}>Pular</button></header>
      <Corpo e={e} sexo={perfil!.sexo} destaque={DESTAQUE[cor]} />
      <section class="painel"><h1>{e.n}</h1><Cronometro key={e.id} seg={30} rotulo="Começar 30 segundos" fim={segue} /><p class="miudo">Depois, faça uma ou duas séries leves do primeiro exercício antes de contar.</p></section>
    </main>
  )
}

function Series({ acabar }: { acabar: () => void }) {
  const est = useEstado()
  const a = est.ativa!
  const p = est.perfil!
  const item = a.dia.itens[a.i]
  const e = ex(item.ex)
  const feitas = a.feitas[a.i]
  const livre = a.tipo === 'mobilidade'
  const tempo = livre || porTempo(e)
  const carga = !livre && comCarga(e)
  const guardada = est.cargas[item.ex]?.kg ?? 0
  const ultima = feitas[feitas.length - 1]
  const antes = [...est.log].reverse().flatMap((s) => s.ex).find((x) => x.id === item.ex)?.s
  const [reps, mudaReps] = useState(item.lo)
  const [peso, mudaPeso] = useState(guardada)
  const [folha, mudaFolha] = useState<'' | 'trocar' | 'dor' | 'sair' | 'feitas' | 'preparar'>('')
  const [rir, mudaRir] = useState<number | undefined>()
  const [marca, celebra] = useState('')
  const [serie, corrige] = useState<[k: number, n: number] | null>(null)
  const sugerida = a.leve ? cargaLeve(guardada) : guardada
  const falta = useFalta(a.descansoAte, () => { apito(); mudarAtiva(() => ({ descansoAte: 0 })) })
  const ref = useRef<HTMLElement>(null)
  const lista = est.vista === 'lista'
  const [demo, mostraDemo] = useState(false)
  const chegou = useRef(false)

  // Antes de pintar: depois disso, apagaria o que a pessoa já digitou.
  useLayoutEffect(() => {
    mudaReps(ultima?.[0] ?? Math.min(item.hi, Math.max(item.lo, antes?.[0]?.[0] ?? item.lo)))
    mudaPeso(ultima?.[1] ?? sugerida)
    mudaRir(undefined)
  }, [item.ex, a.i])
  // Também antes de pintar, senão o painel pisca.
  useLayoutEffect(() => {
    if (!calmo()) gsap.from('.treino .painel > *', { y: 18, autoAlpha: 0, duration: 0.3, stagger: 0.04, ease: 'expo.out', clearProps: 'all' })
  }, [a.i, a.descansoAte > 0])

  // Na lista, o exercício do momento vem para o alto da tela. Ao abrir, só se ele não for o primeiro.
  useLayoutEffect(() => {
    if (!lista) return
    mostraDemo(false)
    if (chegou.current || a.i > 0) ref.current!.querySelector('[aria-current=step]')?.scrollIntoView({ block: 'start', behavior: calmo() ? 'auto' : 'smooth' })
    chegou.current = true
  }, [a.i, lista])

  const pulando = [...(a.pulados ?? []).filter((k) => k !== a.i), a.i]
  // Na lista dá para fazer fora de ordem: pular leva ao que ainda falta, mesmo que esteja acima.
  const depoisDePular = lista ? depois(a.dia.itens, a.feitas, a.i, pulando)?.i ?? a.dia.itens.length : a.i + 1
  const ultimo = depoisDePular >= a.dia.itens.length
  const vaPara = (i: number) => (i < a.dia.itens.length ? mudarAtiva((x) => ({ ...contar(x), i, descansoAte: 0, pulados: [...pulando.filter((k) => k !== i)] })) : acabar())
  /** Abre um exercício sem marcar o atual como pulado. */
  const abrir = (i: number) => mudarAtiva((x) => ({ ...contar(x), i, descansoAte: 0, pulados: (x.pulados ?? []).filter((k) => k !== i) }))
  const anotar = (r: number) => {
    ligarSom()
    const serie: Serie = rir === undefined || tempo ? [r, carga ? peso : 0] : [r, carga ? peso : 0, rir]
    const novas = [...feitas, serie]
    const vai = depois(a.dia.itens, a.feitas.map((f, k) => (k === a.i ? novas : f)), a.i, a.pulados)
    const recorde = livre ? null : quebra(est.log, item.ex, feitas, serie)
    celebra(recorde ? `${e.n}: ${textoRecorde(item.ex, recorde, serie)}` : '')
    mudaRir(undefined)
    if (!vai) {
      mudarAtiva((x) => ({ ...contar(x), feitas: x.feitas.map((f, k) => (k === x.i ? novas : f)) }))
      return acabar()
    }
    mudarAtiva((x) => ({ ...contar(x), feitas: x.feitas.map((f, k) => (k === x.i ? novas : f)), i: vai.i, descansoAte: vai.descansa && item.r ? Date.now() + item.r * 1000 : 0 }))
  }
  const trocar = (id: string) => {
    const novo: Item = { ...prescrever(ex(id), p, item.r > 60), s: item.s, sup: item.sup }
    mudarAtiva((x) => ({ dia: { ...x.dia, itens: x.dia.itens.map((o, k) => (k === x.i ? novo : o)) }, feitas: x.feitas.map((f, k) => (k === x.i ? [] : f)) }))
    mudaFolha('')
  }
  const doi = (d: Dor) => {
    registrarDor(d)
    mudarAtiva((x) => {
      // Troca o que falta e incomoda; o que já foi feito ou pulado fica como está.
      const itens = x.dia.itens.map((o, k) => {
        if ((k < x.i && (x.feitas[k].length >= o.s || x.pulados?.includes(k))) || !incomoda(ex(o.ex), [d])) return o
        const outro = equivalentes(o.ex, { ...p, dores: [...p.dores, d] }).find((c) => !x.dia.itens.some((y) => y.ex === c.id))
        return outro ? { ...prescrever(outro, p, o.r > 60), s: o.s } : null
      })
      const fica = itens.map((o, k) => [o, o?.ex === x.dia.itens[k].ex ? x.feitas[k] : [], x.gasto[k], k] as const).filter(([o]) => o)
      const novo = new Map(fica.map(([, , , k], n) => [k, n]))
      return { dia: { ...x.dia, itens: fica.map(([o]) => o!) }, gasto: fica.map(([, , t]) => t), feitas: fica.map(([, f]) => f), i: Math.min(fica.filter(([, , , k]) => k < x.i).length, Math.max(0, fica.length - 1)), descansoAte: 0, pulados: (x.pulados ?? []).flatMap((k) => novo.get(k) ?? []) }
    })
    mudaFolha('')
  }

  const cor = a.dia.cor
  const total = a.feitas.reduce((t, f) => t + f.length, 0)
  const volume = Math.round(a.feitas.flat().reduce((t, [r, k]) => t + r * k, 0))
  const verFeitas = total > 0 && <button class="link" onClick={() => mudaFolha('feitas')}>{total === 1 ? '1 série feita' : `${total} séries feitas`}{volume ? `, ${volume.toLocaleString('pt-BR')} kg` : ''}</button>
  const par = item.sup && a.i < a.dia.itens.length - 1 ? a.dia.itens[a.i + 1] : a.i > 0 && a.dia.itens[a.i - 1].sup ? a.dia.itens[a.i - 1] : null
  const aberta = serie && a.feitas[serie[0]]?.[serie[1]]
  const mudaSeries = (k: number, f: (l: Serie[]) => Serie[]) => { mudarAtiva((x) => ({ feitas: x.feitas.map((l, j) => (j === k ? f(l) : l)) })); corrige(null) }
  const completos = a.dia.itens.filter((o, k) => a.feitas[k].length >= o.s).length
  const Nome = lista ? 'h2' : 'h1'
  const painel = falta > 0 ? (
        <section class="painel descanso">
          <p>Descanse. {feitas.length ? `Próxima: série ${feitas.length + 1} de ${item.s}` : `A seguir: ${e.n}`}</p>
          <p class="numero" role="timer" aria-label={`Descanso, ${falta} segundos`}>{relogio(falta)}</p>
          <div class="dupla"><Botao leve onClick={() => mudarAtiva((x) => ({ descansoAte: x.descansoAte + 15000 }))}>Mais 15 s</Botao><Botao onClick={() => mudarAtiva(() => ({ descansoAte: 0 }))}>Já descansei</Botao></div>
          {marca && <p class="faixa-aviso" role="status"><b>Recorde!</b> {marca}.</p>}
          {verFeitas && <div class="pilha">{verFeitas}</div>}
        </section>
      ) : (
        <section class="painel">
          <Nome>{e.n}</Nome>
          {lista && (demo ? <Corpo e={e} sexo={p.sexo} destaque={DESTAQUE.branca} /> : <button class="link" onClick={() => mostraDemo(true)}>Ver o movimento</button>)}
          <p class="meta">{livre ? 'Vá até uma tensão leve, sem dor.' : <>Série {Math.min(feitas.length + 1, item.s)} de {item.s}, {faixa(item.lo, item.hi, tempo)}{!tempo && ' repetições'}{e.u ? ' de cada lado' : ''}.{antes?.length ? ` Da última vez: ${antes.map((s) => (s[1] ? `${s[0]} × ${kg(s[1])}` : s[0])).join(', ')}.` : ''}{par ? ` Em dupla com ${ex(par.ex).n.toLowerCase()}, sem descanso entre os dois.` : ''}{a.leve ? ' Semana leve: menos séries e menos peso.' : ''}</>}</p>
          {tempo ? <Cronometro key={`${a.i}-${feitas.length}`} seg={item.hi} rotulo={`Começar ${item.hi >= 120 ? `${Math.round(item.hi / 60)} minutos` : `${item.hi} segundos`}`} fim={anotar} /> : (<>
            <div class={carga ? 'campos dois' : 'campos'}>
              <Passo rotulo="repetições" valor={reps} muda={mudaReps} max={200} />
              {carga && <Passo rotulo="quilos" valor={peso} muda={mudaPeso} passo={passo(item.ex)} />}
            </div>
            <p class="miudo">{carga && !peso ? `Primeira vez? Escolha um peso em que sobrariam ${item.rir} repetições.` : `Pare quando ainda der para fazer mais ${item.rir}.`}</p>
            {est.esforco && <Esforco valor={rir} muda={mudaRir} />}
            <Botao disabled={!reps} onClick={() => anotar(reps)}>Concluir série</Botao>
          </>)}
          <div class="tripla">
            <button class="link" onClick={() => mudaFolha('trocar')}>Trocar</button>
            <button class="link" onClick={() => mudaFolha('dor')}>Está doendo</button>
            <button class="link" onClick={() => vaPara(depoisDePular)}>{ultimo ? 'Encerrar' : 'Pular'}</button>
          </div>
          {(verFeitas || (carga && peso > 0)) && <div class={verFeitas && carga && peso > 0 ? 'dupla' : 'pilha'}>{carga && peso > 0 && <button class="link" onClick={() => mudaFolha('preparar')}>{e.eq.includes('barra') ? 'Montar a barra' : 'Aquecer'}</button>}{verFeitas}</div>}
        </section>
      )
  const resumo = (o: Item, k: number) => {
    const t = livre || porTempo(ex(o.ex)), n = a.feitas[k].length
    return n >= o.s ? 'Feito' : a.pulados?.includes(k) ? 'Pulado' : n ? `${n} de ${o.s} séries` : `${o.s} × ${faixa(o.lo, o.hi, t)}`
  }
  return (
    <main class={`treino ${cor} ${lista ? 'em-lista' : ''}`} ref={ref}>
      <header><button class="topo" onClick={() => mudaFolha('sair')}>Sair</button><span><Tempo />{lista ? `${completos} de ${a.dia.itens.length} feitos` : `${a.i + 1} de ${a.dia.itens.length}`}</span><a class="topo" href={`#/ex/${item.ex}${e.meu ? '' : '/entenda'}`}>{e.meu ? 'Ver' : 'Entenda'}</a></header>
      {lista ? <>
        <h1 class="so-leitor">{a.dia.nome}</h1>
        <ol class="lista-treino">{a.dia.itens.map((o, k) => {
          const pronto = a.feitas[k].length >= o.s
          return <li key={k} aria-current={k === a.i ? 'step' : undefined}>{k === a.i ? painel : <button class={pronto ? 'pronto' : ''} onClick={() => abrir(k)}><i aria-hidden="true">{pronto ? '✓' : k + 1}</i><b>{ex(o.ex).n}</b><span>{resumo(o, k)}</span></button>}</li>
        })}</ol>
        <Botao leve onClick={() => mudaFolha('sair')}>Encerrar treino</Botao>
      </> : <><Corpo e={e} sexo={p.sexo} destaque={DESTAQUE[cor]} />{painel}</>}
      <Folha aberta={folha === 'preparar'} fechar={() => mudaFolha('')} titulo={e.eq.includes('barra') ? 'Montar a barra' : 'Aquecer'}><Preparar id={item.ex} alvo={peso} /></Folha>
      <Folha aberta={folha === 'feitas'} fechar={() => { mudaFolha(''); corrige(null) }} titulo={aberta ? `Série ${serie![1] + 1}` : 'Séries feitas'}>
        {aberta ? <EditaSerie id={a.dia.itens[serie![0]].ex} serie={aberta} esforco={est.esforco} salvar={(s) => mudaSeries(serie![0], (l) => l.map((o, n) => (n === serie![1] ? s : o)))} apagar={() => mudaSeries(serie![0], (l) => l.filter((_, n) => n !== serie![1]))} />
          : <><p>{total ? 'Toque em uma série para corrigir ou apagar.' : 'Nenhuma série feita ainda.'}</p>{a.dia.itens.map((o, k) => a.feitas[k].length > 0 && <section key={k}><h3>{ex(o.ex).n}</h3>
            <ul class="linhas">{a.feitas[k].map((s, n) => <li key={n}><button class="linha" onClick={() => corrige([k, n])}><span>Série {n + 1}</span><em>{textoSerie(o.ex, s, livre)}</em></button></li>)}</ul>
            {k !== a.i && <button class="link" onClick={() => { mudarAtiva((x) => ({ ...contar(x), i: k, descansoAte: 0, pulados: (x.pulados ?? []).filter((y) => y !== k) })); mudaFolha('') }}>Voltar a este exercício</button>}</section>)}</>}
      </Folha>
      <Folha aberta={folha === 'trocar'} fechar={() => mudaFolha('')} titulo="Trocar por um parecido">
        <ul class="linhas">{equivalentes(item.ex, p).map((o) => <li key={o.id}><button class="linha" onClick={() => trocar(o.id)}>{o.n}</button></li>)}</ul>
        {!equivalentes(item.ex, p).length && <p>Nenhum parecido com o seu equipamento. Você pode pular este exercício.</p>}
      </Folha>
      <Folha aberta={folha === 'dor'} fechar={() => mudaFolha('')} titulo="Onde dói?">
        <p>Pare este exercício. O app troca os que faltam e passa a evitar a região no seu plano.</p>
        <div class="opcoes duas">{(Object.keys(DORES) as Dor[]).map((d) => <button key={d} onClick={() => doi(d)}><b>{DORES[d]}</b></button>)}</div>
        <p class="alerta">Dor no peito, falta de ar fora do comum ou tontura: pare agora e procure atendimento. No Brasil, o SAMU atende pelo 192.</p>
      </Folha>
      <Folha aberta={folha === 'sair'} fechar={() => mudaFolha('')} titulo="Parar por aqui?">
        <div class="pilha">
          <Botao onClick={() => { mudaFolha(''); ir('/') }}>Pausar e voltar depois</Botao>
          {a.feitas.some((s) => s.length) && <Botao leve onClick={acabar}>Encerrar e contar o dia</Botao>}
          <button class="link" onClick={() => { mudar(() => ({ ativa: null })); ir('/') }}>Descartar este treino</button>
        </div>
      </Folha>
    </main>
  )
}

function Final({ fim }: { fim: Fim }) {
  const e = useEstado()
  const { premio, mudancas, sessao, novas } = fim
  const series = sessao.ex.reduce((t, x) => t + x.s.length, 0)
  const recordes = sessao.tipo === 'mobilidade' ? [] : recordesDe(e.log.slice(0, -1), sessao)
  const texto = (m: Fim['mudancas'][number]) => {
    const n = ex(m.ex).n
    if (m.acao === 'avanca') return <><b>{ex(m.novo.ex).n}</b> entra no lugar de {n}. Você passou de nível.</>
    if (m.acao === 'recua') return <><b>{ex(m.novo.ex).n}</b> entra no lugar de {n}, para firmar a base.</>
    if (m.kg) return <><b>{n}</b> {m.acao === 'sobe' ? 'sobe' : 'desce'} para {kg(m.kg)} na próxima.</>
    return <><b>{n}</b> passa para {faixa(m.novo.lo, m.novo.hi, porTempo(ex(m.ex)))}{porTempo(ex(m.ex)) ? '' : ' repetições'}.</>
  }
  return (
    <main class="final">
      <h1><span class="conta"><strong>{premio.sequencia}</strong> {premio.sequencia === 1 ? 'dia' : 'dias'}</span> <span>{premio.fechouBarra ? 'Barra fechada!' : premio.voltou ? 'Que bom ter você de volta.' : premio.sequencia === 1 ? 'A barra começou.' : 'Sequência em pé.'}</span></h1>
      <Barra anilhas={anilhasDe(e, dataDe())} presilhas={e.presilhas} nova={premio.primeiraDoDia} />
      <section class="dia">
        <p class="grande">{sessao.nome}: {series} {series === 1 ? 'série' : 'séries'} em {sessao.min} min.</p>
        {(premio.fechouBarra || premio.voltou) && <p>Você ganhou uma presilha. Ela segura a barra se um dia escapar.</p>}
        {mudancas.length > 0 && <ul class="linhas mudancas">{mudancas.map((m) => <li key={m.ex}><span>{texto(m)}</span></li>)}</ul>}
        {recordes.length > 0 && <p class="faixa-aviso"><b>{recordes.length === 1 ? 'Recorde seu hoje' : 'Recordes seus hoje'}</b>: {recordes.map((r) => `${ex(r.id).n}, ${textoRecorde(r.id, r.tipo, r.s)}`).join('; ')}.</p>}
        {novas.length > 0 && <Confete />}
        {novas.map((n) => <p key={n} class="faixa-aviso">Novo emblema: <b>{n}</b>. Está na sua Estatística.</p>)}
        <Botao href={`#/compartilhar/${e.log.length - 1}`}>Compartilhar o treino</Botao>
        <Botao leve onClick={() => ir('/')}>Pronto</Botao>
      </section>
    </main>
  )
}

import { useEffect, useMemo, useState } from 'preact/hooks'
import gsap from 'gsap'
import { mudar, useEstado } from '../estado'
import { erro as textoErro, ex, existe, familia, MUSCULOS } from '../lib/base'
import { Corpo } from '../ui/Corpo'
import { calmo, ir } from '../ui/pecas'
import { CertoErrado } from './Exercicios'

/** Ordem estável por exercício, para a resposta certa não ficar sempre no mesmo lugar. */
function embaralha<T>(l: T[], chave: string): T[] {
  let h = 7
  for (const c of chave) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return l.map((x, i) => [((h ^ (i * 2654435761)) * 1103515245 + 12345) >>> 0, x] as const).sort((a, b) => a[0] - b[0]).map(([, x]) => x)
}

function Pergunta({ texto, opcoes, certa, resposta, porque, responde }: { texto: string; opcoes: string[]; certa: string; resposta: string | null; porque: string; responde: (r: string) => void }) {
  return (<>
    <h1>{texto}</h1>
    <div class="respostas">{opcoes.map((o) => <button key={o} disabled={!!resposta} class={resposta ? (o === certa ? 'certa' : o === resposta ? 'errada' : '') : ''} onClick={() => responde(o)}>{o}{resposta && o === certa ? ' ✓' : ''}</button>)}</div>
    <div role="status">{resposta && <p class="porque"><b>{resposta === certa ? 'Isso.' : 'Quase.'}</b> {porque}</p>}</div>
  </>)
}

export function Entenda({ id }: { id: string }) {
  const est = useEstado()
  const valido = existe(id)
  const e = valido ? ex(id) : null!
  const [etapa, mudaE] = useState(0)
  const [r1, mudaR1] = useState<string | null>(null)
  const [r2, mudaR2] = useState<string | null>(null)
  const [ponto, mudaPonto] = useState<number | undefined>(undefined)
  const [lento, mudaLento] = useState(false)
  const [errado, mudaErrado] = useState(0)
  const [certo, mudaCerto] = useState(false)
  const alvo = valido ? MUSCULOS[e.m[0][0]] : ''
  const opcoesM = useMemo(() => {
    if (!valido) return []
    const nos = new Set(e.m.map(([m]) => m))
    // As alternativas erradas são músculos que realmente não trabalham aqui.
    const fora = embaralha(['Quads', 'Chest', 'Biceps', 'Calves', 'Lats', 'Triceps', 'Hamstrings', 'Side Delts', 'Glutes'].filter((m) => !nos.has(m)), id).slice(0, 2)
    return embaralha([alvo, ...fora.map((m) => MUSCULOS[m])], `${id}m`)
  }, [id])
  useEffect(() => { if (!calmo()) gsap.from('.entenda .painel > *', { x: 28, autoAlpha: 0, duration: 0.32, stagger: 0.04, ease: 'expo.out', clearProps: 'all' }) }, [etapa])
  if (!valido) { ir('/exercicios'); return null }

  const f = familia(e)
  const etapas = ['musculo', 'passos', ...(e.e.length ? ['erros'] : []), 'porque']
  const qual = etapas[etapa]
  const falha = e.e[errado]
  const liberado = qual === 'musculo' ? !!r1 : qual === 'porque' ? !!r2 : true
  const sair = () => { if (history.length > 1) history.back(); else ir(`/ex/${id}`) }
  const segue = () => {
    if (etapa < etapas.length - 1) { mudaPonto(undefined); mudaE(etapa + 1); return }
    if (!est.aulas.includes(id)) mudar((s) => ({ aulas: [...s.aulas, id] }))
    sair()
  }
  return (
    <main class="treino branca entenda">
      <header><button class="topo" onClick={sair}>Sair</button><span>{e.n}</span><span class="topo" aria-label={`Etapa ${etapa + 1} de ${etapas.length}`}>{etapa + 1}/{etapas.length}</span></header>
      <Corpo e={e} sexo={est.perfil!.sexo} musculo={qual === 'musculo' ? (r1 ? 1 : -1) : 0} velocidade={lento ? 0.35 : 1} ponto={qual === 'passos' ? ponto : undefined}
        erro={qual === 'erros' && falha ? { id: falha[0], region: falha[2] } : null} certo={certo} />
      <section class="painel">
        {qual === 'musculo' && <Pergunta texto="Olhe o movimento. Quem faz mais força?" opcoes={opcoesM} certa={alvo} resposta={r1} responde={mudaR1}
          porque={`${alvo} em destaque no corpo.${e.m.length > 1 ? ` Quem ajuda: ${e.m.slice(1, 4).map(([m]) => MUSCULOS[m].toLowerCase()).join(', ')}.` : ''}`} />}
        {qual === 'passos' && <>
          <h1>Percorra o movimento</h1>
          {!e.gif && <label class="regua"><span>Arraste para ir quadro a quadro</span><input type="range" min={0} max={1000} value={(ponto ?? 0) * 1000} onInput={(x) => mudaPonto(x.currentTarget.valueAsNumber / 1000)} /></label>}
          {!e.gif && <div class="dupla"><button class="secundario" onClick={() => mudaPonto(ponto === undefined ? 0 : undefined)}>{ponto === undefined ? 'Parar' : 'Rodar'}</button><button class="secundario" aria-pressed={lento} onClick={() => mudaLento(!lento)}>Câmera lenta</button></div>}
          <p>{f.prep}</p><ol class="passos">{f.passos.map((x) => <li key={x}>{x}</li>)}</ol>
          <p><b>Respiração.</b> {f.resp}</p><p><b>O que sentir.</b> {f.sente}</p>
        </>}
        {qual === 'erros' && falha && <>
          <h1>{textoErro(falha[1])[0]}</h1>
          <CertoErrado certo={certo} muda={mudaCerto} />
          <p>{textoErro(falha[1])[1]}</p>
          {e.e.length > 1 && <div class="fichas" role="group" aria-label="Outros erros">{e.e.map((x, i) => <button key={x[0]} aria-pressed={errado === i} onClick={() => { mudaErrado(i); mudaCerto(false) }}>{textoErro(x[1])[0]}</button>)}</div>}
        </>}
        {qual === 'porque' && <Pergunta texto={f.pergunta} opcoes={embaralha([...f.opcoes], id)} certa={f.opcoes[0]} resposta={r2} responde={mudaR2} porque={f.porque} />}
        <button class="principal" disabled={!liberado} onClick={segue}>{etapa < etapas.length - 1 ? 'Continuar' : 'Entendi o movimento'}</button>
      </section>
    </main>
  )
}

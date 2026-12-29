import { useMemo, useState } from 'preact/hooks'
import { mudar, tirarMeu, useEstado } from '../estado'
import { comCarga, EQUIPAMENTOS, erro as textoErro, ex, existe, EXERCICIOS, familia, incomoda, MUSCULOS, porTempo, proprios, semAcento, type Exercicio } from '../lib/base'
import { disponivel, prescrever } from '../lib/plano'
import { Boneco } from '../ui/Boneco'
import { Corpo } from '../ui/Corpo'
import { Curva } from '../ui/Curva'
import { FormularioMeu } from '../ui/Meu'
import { Botao, Seletor, Folha, ir, kg } from '../ui/pecas'
import { curva, marcas } from '../lib/treino'
import { Vidro } from '../vidro/Vidro'

const INDICE = EXERCICIOS.map((e) => [semAcento([e.n, e.en, ...(e.a ?? []), ...e.m.slice(0, 2).map(([m]) => MUSCULOS[m]), familia(e).nome].join(' ')), e] as const)
const NIVEL = ['', 'Iniciante', 'Intermediário', 'Avançado']
// O filtro sobrevive à ida e volta entre a lista e um exercício.
let filtro = { q: '', tipo: '', musculo: '', meus: false }

const TIPOS = [['', 'Todos'], ['musculacao', 'Musculação'], ['calistenia', 'Calistenia'], ['mobilidade', 'Mobilidade']] as const

export function Busca({ escolher, corpo }: { escolher?: (e: Exercicio) => void; corpo?: boolean }) {
  const { perfil, proprios: criados } = useEstado()
  const [criando, cria] = useState(false)
  const [f, muda] = useState(filtro)
  const [ate, mais] = useState(40)
  const [filtrando, filtra] = useState(false)
  const set = (x: Partial<typeof filtro>) => { filtro = { ...f, ...x }; muda(filtro); mais(40) }
  const lista = useMemo(() => {
    const termos = semAcento(f.q).split(/\s+/).filter(Boolean)
    const seus = proprios().map((e) => [semAcento(`${e.n} ${MUSCULOS[e.m[0][0]]}`), e] as const)
    return [...seus, ...INDICE].filter(([t, e]) => termos.every((q) => t.includes(q))
      && (!f.tipo || (f.tipo === 'musculacao' ? comCarga(e) : f.tipo === 'calistenia' ? e.p !== 'Cardio' && e.p !== 'Mobility' && e.p !== 'Stretch' && e.eq.every((q) => ['barrafixa', 'paralelas', 'fita', 'caixote', 'banco'].includes(q)) : e.p === 'Mobility' || e.p === 'Stretch'))
      && (!f.musculo || e.m.some(([m, v]) => m === f.musculo && v >= 0.8))
      && (!f.meus || disponivel(e, perfil!))).map(([, e]) => e)
      // Com um músculo escolhido, quem o tem como alvo vem antes.
      .sort((a, b) => (f.musculo ? Number(b.m[0][0] === f.musculo) - Number(a.m[0][0] === f.musculo) : 0))
  }, [f, perfil, criados])
  const ativos: [string, Partial<typeof filtro>][] = [
    ...(f.tipo ? [[TIPOS.find(([v]) => v === f.tipo)![1], { tipo: '' }] as [string, Partial<typeof filtro>]] : []),
    ...(f.musculo ? [[MUSCULOS[f.musculo], { musculo: '' }] as [string, Partial<typeof filtro>]] : []),
    ...(f.meus ? [['Serve para mim', { meus: false }] as [string, Partial<typeof filtro>]] : []),
  ]
  return (
    <div class="busca">
      {corpo && <>
        <p class="miudo">Toque em um músculo para ver os exercícios dele.</p>
        <Boneco sexo={perfil!.sexo} forca={f.musculo ? { [f.musculo]: 1 } : {}} toca={(m) => set({ musculo: filtro.musculo === m ? '' : m })} rotulo={`Corpo em 3D para escolher o músculo. ${f.musculo ? `Escolhido: ${MUSCULOS[f.musculo]}` : 'Nenhum escolhido'}. Em Filtros, a lista Músculo faz o mesmo.`} />
      </>}
      <div class="procura">
        <input type="search" placeholder="Buscar" aria-label="Buscar exercício" value={f.q} onInput={(x) => set({ q: x.currentTarget.value })} />
        <button class="filtros" aria-label={ativos.length ? `Filtros, ${ativos.length} em uso` : 'Filtros'} aria-haspopup="dialog" onClick={() => filtra(true)}><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M7 12h10M10 17h4" /></svg>Filtros{ativos.length > 0 && <b>{ativos.length}</b>}</button>
      </div>
      {ativos.length > 0 && <div class="fichas usados">{ativos.map(([nome, x]) => <button key={nome} aria-label={`Tirar filtro ${nome}`} onClick={() => set(x)}>{nome}<span aria-hidden="true">✕</span></button>)}</div>}
      <p class="miudo" aria-live="polite">{lista.length} {lista.length === 1 ? 'exercício' : 'exercícios'}</p>
      <ul class="linhas">{lista.slice(0, ate).map((e) => <li key={e.id}>{escolher
        ? <button class="linha" onClick={() => escolher(e)}><span>{e.n}</span><em>{MUSCULOS[e.m[0][0]]}</em></button>
        : <a class="linha" href={`#/ex/${e.id}`}><span>{e.n}</span><em>{MUSCULOS[e.m[0][0]]}</em></a>}</li>)}</ul>
      {!lista.length && <p>Nada com esse filtro. Tente um nome mais curto ou tire um filtro.</p>}
      {lista.length > ate && <Botao leve onClick={() => mais(ate + 60)}>Mostrar mais</Botao>}
      <button class="link" onClick={() => cria(true)}>Criar um exercício seu</button>
      <Folha aberta={filtrando} fechar={() => filtra(false)} titulo="Filtros">
        <h3>Tipo</h3>
        <div class="fichas">{TIPOS.map(([v, n]) => <button key={v} aria-pressed={f.tipo === v} onClick={() => set({ tipo: v })}>{n}</button>)}</div>
        <label class="campo"><span>Músculo</span><select aria-label="Músculo" value={f.musculo} onChange={(x) => set({ musculo: x.currentTarget.value })}><option value="">Todo músculo</option>{Object.entries(MUSCULOS).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
        <label class="marca"><input type="checkbox" checked={f.meus} onChange={() => set({ meus: !f.meus })} /><span>Só o que serve para mim, com meu equipamento e sem o que dói</span></label>
        <Botao onClick={() => filtra(false)}>{lista.length === 1 ? 'Ver 1 exercício' : `Ver ${lista.length} exercícios`}</Botao>
        {ativos.length > 0 && <button class="link largo" onClick={() => set({ tipo: '', musculo: '', meus: false })}>Limpar filtros</button>}
      </Folha>
      <Folha aberta={criando} fechar={() => cria(false)} titulo="Seu exercício"><FormularioMeu pronto={(id) => { cria(false); if (escolher) escolher(ex(id)); else ir(`/ex/${id}`) }} /></Folha>
    </div>
  )
}

export const Exercicios = () => <main><h1>Exercícios</h1><Busca corpo /></main>

/** O que a pessoa já fez neste exercício: recordes e curva. */
function SeuHistorico({ id }: { id: string }) {
  const est = useEstado()
  const m = marcas(est.log, id)
  if (!m.n) return null
  const { pesa, pontos } = curva(est.log, id)
  const tempo = porTempo(ex(id))
  const corpo = est.pesos[est.pesos.length - 1]?.kg
  const forca = Math.round(m.rm)
  const texto = (v: number) => (pesa ? kg(v) : tempo ? `${v} s` : `${v} ${v === 1 ? 'repetição' : 'repetições'}`)
  return (<>
    <h2>Seu histórico</h2>
    <dl class="numeros">
      {pesa ? <><div><dt>maior carga, kg</dt><dd>{String(m.kg).replace('.', ',')}</dd></div>{forca > 0 && <div><dt>força estimada, kg</dt><dd>{forca}</dd></div>}</> : <div><dt>{tempo ? 'segundos, no máximo' : 'repetições, no máximo'}</dt><dd>{m.reps}</dd></div>}
      <div><dt>{m.n === 1 ? 'série' : 'séries'}</dt><dd>{m.n}</dd></div>
      {pesa && corpo && <div><dt>do peso do corpo</dt><dd>{Math.round((m.kg / corpo) * 100)}%</dd></div>}
    </dl>
    {pontos.length > 1 ? <Curva pontos={pontos} texto={texto} rotulo={pesa ? 'Força estimada' : tempo ? 'Tempo' : 'Repetições'} /> : <p>A curva aparece no segundo dia em que você fizer este exercício.</p>}
    {pesa && <p class="miudo">Força estimada é o peso que você levantaria uma vez só, calculado pelas suas séries de até 12 repetições. Não precisa testar.</p>}
  </>)
}

export function Detalhe({ id }: { id: string }) {
  const est = useEstado()
  const [musculo, mudaM] = useState(0)
  const [erro, mudaErro] = useState<number | null>(null)
  const [certo, mudaCerto] = useState(false)
  const [folha, mudaFolha] = useState(false)
  const [editando, edita] = useState(false)
  // A mídia fica fora do estado: ao salvar, a tela a lê de novo.
  const [vez, refaz] = useState(0)
  if (!existe(id)) return <main><h1>Exercício não encontrado</h1><a href="#/exercicios">Ver todos</a></main>
  const e = ex(id)
  const f = e.meu ? null : familia(e)
  const p = est.perfil!
  const alvo = erro === null ? null : e.e[erro]
  const junta = (lista: 'plano' | 'meus', i: number) => {
    mudar((s) => ({ [lista]: s[lista].map((d, k) => (k === i && !d.itens.some((o) => o.ex === id) ? { ...d, itens: [...d.itens, prescrever(e, p, e.m.length > 2)] } : d)) }))
    mudaFolha(false)
  }
  return (
    <main class="detalhe">
      <div class="palco"><a class="volta" data-glass-host="" href="#/exercicios" onClick={(x) => { if (history.length > 1) { x.preventDefault(); history.back() } }}><Vidro />← Voltar</a>
        <Corpo key={vez} e={e} sexo={p.sexo} musculo={musculo} erro={alvo && { id: alvo[0], region: alvo[2] }} certo={certo} /></div>
      <h1>{e.n}</h1>
      <p class="miudo">{[NIVEL[e.nv], ...(e.eq.length ? e.eq.map((q) => EQUIPAMENTOS[q]) : ['Só o corpo']), ...(e.u ? ['Um lado por vez'] : [])].join(', ')}</p>
      {incomoda(e, p.dores) && <p class="alerta">Este exercício costuma irritar uma região que você marcou. Faça só se estiver confortável.</p>}
      {e.d && <p class="grande">{e.d}</p>}
      {f && <Botao href={`#/ex/${id}/entenda`}>Entender o movimento</Botao>}
      {!p.restrito && <Botao leve onClick={() => mudaFolha(true)}>Pôr em um treino</Botao>}
      {e.meu && <Botao leve onClick={() => edita(true)}>Corrigir exercício</Botao>}
      {e.meu && <button class="link" onClick={() => { if (confirm(`Tirar "${e.n}" das listas e dos seus treinos? O que você já fez continua no histórico.`)) { ir('/exercicios'); tirarMeu(id) } }}>Tirar das listas</button>}
      <SeuHistorico id={id} />
      <h2>Quem trabalha</h2>
      <div class="fichas" role="group" aria-label="Destacar músculo">{e.m.map(([m, v], i) => <button key={m} aria-pressed={musculo === i + 1} onClick={() => { mudaErro(null); mudaM(musculo === i + 1 ? 0 : i + 1) }}>{MUSCULOS[m]}<em>{v >= 0.95 ? 'principal' : v >= 0.6 ? 'ajuda muito' : 'ajuda'}</em></button>)}</div>
      {f && <><h2>Como fazer</h2>
      <p>{f.prep}</p>
      <ol class="passos">{f.passos.map((x) => <li key={x}>{x}</li>)}</ol>
      <p><b>Respiração.</b> {f.resp}</p>
      <p><b>O que sentir.</b> {f.sente}</p></>}
      {e.e.length > 0 && <>
        <h2>Erros comuns</h2>
        <ul class="erros">{e.e.map(([ident, rotulo], i) => { const [n, porque] = textoErro(rotulo); return (
          <li key={ident}><button aria-expanded={erro === i} onClick={() => { mudaErro(erro === i ? null : i); mudaCerto(false); if (erro !== i) document.querySelector('.palco')?.scrollIntoView({ behavior: 'smooth' }) }}>{n}</button>
            {erro === i && <><p>{porque}</p><CertoErrado certo={certo} muda={mudaCerto} /></>}</li>) })}</ul>
      </>}
      <Folha aberta={editando} fechar={() => edita(false)} titulo="Seu exercício"><FormularioMeu de={est.proprios.find((x) => x.id === id)} pronto={() => { edita(false); refaz((n) => n + 1) }} /></Folha>
      <Folha aberta={folha} fechar={() => mudaFolha(false)} titulo="Em qual treino?">
        <ul class="linhas">
          {(['plano', 'meus'] as const).flatMap((l) => est[l].map((d, i) => { const tem = d.itens.some((o) => o.ex === id); return <li key={l + i}><button class="linha" disabled={tem} onClick={() => junta(l, i)}><span>{d.nome}</span><em>{tem ? 'já está' : ''}</em></button></li> }))}
          <li><button class="linha" onClick={() => { mudar((s) => ({ meus: [...s.meus, { nome: `Meu treino ${s.meus.length + 1}`, cor: 'verde', itens: [prescrever(e, p, e.m.length > 2)] }] })); mudaFolha(false) }}><span>Novo treino</span></button></li>
        </ul>
      </Folha>
    </main>
  )
}

export const CertoErrado = ({ certo, muda }: { certo: boolean; muda: (c: boolean) => void }) => (
  <Seletor rotulo="Comparar" valor={certo ? 'certo' : 'errado'} muda={(v) => muda(v === 'certo')} opcoes={[['certo', 'Certo'], ['errado', 'Errado']]} />
)

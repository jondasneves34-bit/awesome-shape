import { useMemo, useState } from 'preact/hooks'
import { mudar, useEstado } from '../estado'
import { comCarga, EQUIPAMENTOS, erro as textoErro, ex, existe, EXERCICIOS, familia, incomoda, MUSCULOS, semAcento, type Exercicio } from '../lib/base'
import { disponivel, prescrever } from '../lib/plano'
import { Boneco } from '../ui/Boneco'
import { Corpo } from '../ui/Corpo'
import { Folha } from '../ui/pecas'

const INDICE = EXERCICIOS.map((e) => [semAcento([e.n, e.en, ...(e.a ?? []), ...e.m.slice(0, 2).map(([m]) => MUSCULOS[m]), familia(e).nome].join(' ')), e] as const)
const NIVEL = ['', 'Iniciante', 'Intermediário', 'Avançado']
// O filtro sobrevive à ida e volta entre a lista e um exercício.
let filtro = { q: '', tipo: '', musculo: '', meus: false }

export function Busca({ escolher, corpo }: { escolher?: (e: Exercicio) => void; corpo?: boolean }) {
  const { perfil } = useEstado()
  const [f, muda] = useState(filtro)
  const [ate, mais] = useState(40)
  const set = (x: Partial<typeof filtro>) => { filtro = { ...f, ...x }; muda(filtro); mais(40) }
  const lista = useMemo(() => {
    const termos = semAcento(f.q).split(/\s+/).filter(Boolean)
    return INDICE.filter(([t, e]) => termos.every((q) => t.includes(q))
      && (!f.tipo || (f.tipo === 'musculacao' ? comCarga(e) : f.tipo === 'calistenia' ? e.p !== 'Cardio' && e.p !== 'Mobility' && e.p !== 'Stretch' && e.eq.every((q) => ['barrafixa', 'paralelas', 'fita', 'caixote', 'banco'].includes(q)) : e.p === 'Mobility' || e.p === 'Stretch'))
      && (!f.musculo || e.m.some(([m, v]) => m === f.musculo && v >= 0.8))
      && (!f.meus || disponivel(e, perfil!))).map(([, e]) => e)
      // Com um músculo escolhido, quem o tem como alvo vem antes.
      .sort((a, b) => (f.musculo ? Number(b.m[0][0] === f.musculo) - Number(a.m[0][0] === f.musculo) : 0))
  }, [f, perfil])
  return (
    <div class="busca">
      {corpo && <>
        <p>{f.musculo ? <>Mostrando <b>{MUSCULOS[f.musculo].toLowerCase()}</b>. <button class="link" onClick={() => set({ musculo: '' })}>Ver todos</button></> : 'Toque em um músculo do corpo para ver os exercícios dele. Arraste para girar.'}</p>
        <Boneco sexo={perfil!.sexo} forca={f.musculo ? { [f.musculo]: 1 } : {}} toca={(m) => set({ musculo: filtro.musculo === m ? '' : m })} rotulo={`Corpo em 3D para escolher o músculo. ${f.musculo ? `Escolhido: ${MUSCULOS[f.musculo]}` : 'Nenhum escolhido'}. A lista Músculo, abaixo, faz o mesmo.`} />
      </>}
      <input type="search" placeholder="Agachamento, costas, barra" aria-label="Buscar exercício" value={f.q} onInput={(x) => set({ q: x.currentTarget.value })} />
      <div class="fichas">
        {[['musculacao', 'Musculação'], ['calistenia', 'Calistenia'], ['mobilidade', 'Mobilidade']].map(([v, n]) => <button key={v} aria-pressed={f.tipo === v} onClick={() => set({ tipo: f.tipo === v ? '' : v })}>{n}</button>)}
        <button aria-pressed={f.meus} onClick={() => set({ meus: !f.meus })}>Serve para mim</button>
        <select aria-label="Músculo" value={f.musculo} onChange={(x) => set({ musculo: x.currentTarget.value })}><option value="">Todo músculo</option>{Object.entries(MUSCULOS).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select>
      </div>
      <p class="miudo" aria-live="polite">{lista.length} {lista.length === 1 ? 'exercício' : 'exercícios'}</p>
      <ul class="linhas">{lista.slice(0, ate).map((e) => <li key={e.id}>{escolher
        ? <button class="linha" onClick={() => escolher(e)}><span>{e.n}</span><em>{MUSCULOS[e.m[0][0]]}</em></button>
        : <a class="linha" href={`#/ex/${e.id}`}><span>{e.n}</span><em>{MUSCULOS[e.m[0][0]]}</em></a>}</li>)}</ul>
      {!lista.length && <p>Nada com esse filtro. Tente um nome mais curto ou desligue "Serve para mim".</p>}
      {lista.length > ate && <button class="secundario" onClick={() => mais(ate + 60)}>Mostrar mais</button>}
    </div>
  )
}

export const Exercicios = () => <main><h1>Exercícios</h1><Busca corpo /></main>

export function Detalhe({ id }: { id: string }) {
  const est = useEstado()
  const [musculo, mudaM] = useState(0)
  const [erro, mudaErro] = useState<number | null>(null)
  const [certo, mudaCerto] = useState(false)
  const [folha, mudaFolha] = useState(false)
  if (!existe(id)) return <main><h1>Exercício não encontrado</h1><a href="#/exercicios">Ver todos</a></main>
  const e = ex(id)
  const f = familia(e)
  const p = est.perfil!
  const alvo = erro === null ? null : e.e[erro]
  const junta = (lista: 'plano' | 'meus', i: number) => {
    mudar((s) => ({ [lista]: s[lista].map((d, k) => (k === i && !d.itens.some((o) => o.ex === id) ? { ...d, itens: [...d.itens, prescrever(e, p, e.m.length > 2)] } : d)) }))
    mudaFolha(false)
  }
  return (
    <main class="detalhe">
      <div class="palco"><a class="volta" href="#/exercicios" onClick={(x) => { if (history.length > 1) { x.preventDefault(); history.back() } }}>← Voltar</a>
        <Corpo e={e} sexo={p.sexo} musculo={musculo} erro={alvo && { id: alvo[0], region: alvo[2] }} certo={certo} /></div>
      <h1>{e.n}</h1>
      <p class="miudo">{[NIVEL[e.nv], ...(e.eq.length ? e.eq.map((q) => EQUIPAMENTOS[q]) : ['Só o corpo']), ...(e.u ? ['Um lado por vez'] : [])].join(', ')}</p>
      {incomoda(e, p.dores) && <p class="alerta">Este exercício costuma irritar uma região que você marcou. Faça só se estiver confortável.</p>}
      {e.d && <p class="grande">{e.d}</p>}
      <a class="principal" href={`#/ex/${id}/entenda`}>Entender o movimento</a>
      {!p.restrito && <button class="secundario" onClick={() => mudaFolha(true)}>Pôr em um treino</button>}
      <h2>Quem trabalha</h2>
      <div class="fichas" role="group" aria-label="Destacar músculo">{e.m.map(([m, v], i) => <button key={m} aria-pressed={musculo === i + 1} onClick={() => { mudaErro(null); mudaM(musculo === i + 1 ? 0 : i + 1) }}>{MUSCULOS[m]}<em>{v >= 0.95 ? 'principal' : v >= 0.6 ? 'ajuda muito' : 'ajuda'}</em></button>)}</div>
      <h2>Como fazer</h2>
      <p>{f.prep}</p>
      <ol class="passos">{f.passos.map((x) => <li key={x}>{x}</li>)}</ol>
      <p><b>Respiração.</b> {f.resp}</p>
      <p><b>O que sentir.</b> {f.sente}</p>
      {e.e.length > 0 && <>
        <h2>Erros comuns</h2>
        <ul class="erros">{e.e.map(([ident, rotulo], i) => { const [n, porque] = textoErro(rotulo); return (
          <li key={ident}><button aria-expanded={erro === i} onClick={() => { mudaErro(erro === i ? null : i); mudaCerto(false); if (erro !== i) document.querySelector('.palco')?.scrollIntoView({ behavior: 'smooth' }) }}>{n}</button>
            {erro === i && <><p>{porque}</p><CertoErrado certo={certo} muda={mudaCerto} /></>}</li>) })}</ul>
      </>}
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
  <div class="seletor" role="group" aria-label="Comparar"><button class="certo" aria-pressed={certo} onClick={() => muda(true)}>Certo</button><button class="errado" aria-pressed={!certo} onClick={() => muda(false)}>Errado</button></div>
)

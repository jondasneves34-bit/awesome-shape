import { useState } from 'preact/hooks'
import type { Membro } from '../lib/amigos'
import { sequenciaDe, type Pessoa } from '../lib/amigos'
import { ex, porTempo } from '../lib/base'
import { classificar, emComum, ganha, MEDIDAS, pontosDe, valorDe, type Medida, type Numeros } from '../lib/placar'
import type { Serie } from '../lib/progresso'
import { Avatar } from './Avatar'
import { curta, kg, Seletor } from './pecas'

type Qual = 'semana' | 'mes'
const n = (x: number) => x.toLocaleString('pt-BR')
const texto = (v: number, m: Medida) => (m === 'pontos' ? `${n(v)} pts` : m === 'esf' ? `${n(v)}%` : m === 'tex' ? (v ? `${n(Math.round(v / 6) / 10)} min` : '–') : m === 'kg' ? `${n(v)} kg` : m === 'min' ? (v >= 60 ? `${Math.floor(v / 60)} h ${v % 60} min` : `${v} min`) : m === 'seguidos' || m === 'dias' ? `${n(v)} ${v === 1 ? 'dia' : 'dias'}` : n(v))
const Quando = ({ valor, muda }: { valor: Qual; muda: (q: Qual) => void }) => <Seletor<Qual> rotulo="Período" valor={valor} muda={muda} opcoes={[['semana', 'Esta semana'], ['mes', 'Este mês']]} />
const serie = (id: string, [r, k]: Serie) => (porTempo(ex(id)) ? `${r} s` : k ? `${r} × ${kg(k)}` : `${r} rep.`)

/** Lugares de um grupo na medida escolhida. */
export function Placar({ membros, eu, hoje }: { membros: Membro[]; eu: string; hoje: string }) {
  const [m, muda] = useState<Medida>('pontos')
  const [q, mudaQ] = useState<Qual>('semana')
  const lista = classificar(membros.map((p) => ({ quem: p, valor: valorDe(p.numeros, sequenciaDe(p, hoje), m, q, hoje) })))
  const max = m === 'pontos' ? 100 : Math.max(1, ...lista.map((x) => x.valor ?? 0))
  return (<>
    {m !== 'seguidos' && <Quando valor={q} muda={mudaQ} />}
    <label class="campo"><span>Ordenar por</span><select aria-label="Ordenar por" value={m} onChange={(x) => muda(x.currentTarget.value as Medida)}>{Object.entries(MEDIDAS).filter(([k]) => k !== 'tex').map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
    <ol class="placar-grupo">{lista.map(({ quem, valor, lugar }) => <li key={quem.id} class={quem.id === eu ? 'eu' : ''}>
      <b class="lugar">{lugar ? `${lugar}º` : '–'}</b><Avatar de={quem} lado={36} /><span class="nome">{quem.apelido}{quem.id === eu && ' (você)'}</span><span class="valor">{valor === null ? 'não compara' : texto(valor, m)}</span>
      <div aria-hidden="true"><i style={{ width: `${((valor ?? 0) / max) * 100}%` }} /></div>
      {m === 'pontos' && quem.numeros && (() => { const p = pontosDe(quem.numeros, sequenciaDe(quem, hoje), q, hoje); return <small>Sequência {p.sequencia}, intensidade {p.intensidade}, tempo {p.tempo}</small> })()}
    </li>)}</ol>
    {m === 'pontos' && <details class="miudo"><summary>Como os pontos são contados</summary><p>São até 100 pontos. Sequência vale 40, com nota cheia em 30 dias seguidos. Intensidade vale 40 e mede quão perto do seu próprio melhor foram suas séries, então quem levanta menos disputa de igual para igual. Tempo vale 20, com nota cheia de 3 a 8 minutos por exercício, em média: apressar o descanso não rende pontos.</p></details>}
  </>)
}

/** Eu e um amigo lado a lado. */
export function Versus({ amigo, meus, dele, eu, hoje }: { amigo: Pessoa; meus: Numeros; dele: Numeros; eu: Pessoa; hoje: string }) {
  const [q, mudaQ] = useState<Qual>('semana')
  const [todos, abre] = useState(false)
  const pares = emComum(meus, dele)
  const linha = (nome: string, a: string, b: string, quem: number) => <tr key={nome}><td class={quem > 0 ? 'ganha' : ''}>{a}</td><th scope="row">{nome}</th><td class={quem < 0 ? 'ganha' : ''}>{b}</td></tr>
  const topo = <thead><tr><th scope="col">Você</th><td /><th scope="col">{amigo.apelido}</th></tr></thead>
  return (<>
    <Quando valor={q} muda={mudaQ} />
    <table class="versus">{topo}<tbody>
      {(Object.keys(MEDIDAS) as Medida[]).map((m) => { const a = valorDe(meus, sequenciaDe(eu, hoje), m, q, hoje)!, b = valorDe(dele, sequenciaDe(amigo, hoje), m, q, hoje)!; return linha(MEDIDAS[m], texto(a, m), texto(b, m), m === 'tex' ? 0 : a - b) })}
    </tbody></table>
    <h3>Melhores séries</h3>
    {pares.length ? <><table class="versus">{topo}<tbody>{pares.slice(0, todos ? 40 : 5).map((x) => linha(ex(x.id).n, serie(x.id, x.eu), serie(x.id, x.outro), ganha(x.eu, x.outro)))}</tbody></table>
      {pares.length > 5 && <button class="link" onClick={() => abre(!todos)}>{todos ? 'Mostrar menos' : `Ver os ${pares.length} exercícios`}</button>}</> : <p>Aparecem quando vocês dois fizerem o mesmo exercício.</p>}
    {dele.ultimo && <><h3>Último treino de {amigo.apelido}</h3><p>{dele.ultimo.nome}, {curta(dele.ultimo.d, true)}: {dele.ultimo.min} min{dele.ultimo.kg ? ` e ${n(dele.ultimo.kg)} kg no total` : ''}.</p>
      <ul class="linhas">{dele.ultimo.ex.map(([id, r, k]) => <li key={id}>{ex(id).n}<span>{serie(id, [r, k])}</span></li>)}</ul></>}
  </>)
}

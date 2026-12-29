import { useState } from 'preact/hooks'
import { guardarSessao, useEstado, type Sessao } from '../estado'
import { ex, porTempo } from '../lib/base'
import { corDe } from '../lib/planilha'
import { kgDe } from '../lib/numeros'
import type { Dia } from '../lib/plano'
import type { Serie } from '../lib/progresso'
import { dataDe, somar } from '../lib/sequencia'
import { recordesDe } from '../lib/treino'
import { Botao, curta, Folha, ir, longa, Passo } from '../ui/pecas'
import { EditaSerie, textoRecorde, textoSerie } from '../ui/Serie'
import { Busca } from './Exercicios'

export function Historico() {
  const e = useEstado()
  const [ate, mais] = useState(30)
  const lista = e.log.map((s, i) => [s, i] as const).reverse()
  return (
    <main>
      <a class="volta" href="#/estatistica">← Estatística</a>
      <h1>Histórico</h1>
      <p>{lista.length ? 'Toque em um treino para ver, corrigir ou apagar.' : 'Seus treinos aparecem aqui assim que você concluir o primeiro.'}</p>
      <ol class="resumo">{lista.slice(0, ate).map(([s, i]) => {
        const series = s.ex.reduce((t, x) => t + x.s.length, 0), total = Math.round(kgDe(s))
        return <li key={i}><a href={`#/historico/${i}`}><i class={`cor ${s.cor}`} /><div><b>{s.nome}</b><span>{longa(s.d)}{s.d.slice(0, 4) !== dataDe().slice(0, 4) ? ` de ${s.d.slice(0, 4)}` : ''}. {s.min} min, {total ? `${total.toLocaleString('pt-BR')} kg` : `${series} ${series === 1 ? 'série' : 'séries'}`}</span></div></a></li>
      })}</ol>
      {lista.length > ate && <Botao leve onClick={() => mais(ate + 60)}>Mostrar mais</Botao>}
      <Botao href="#/historico/novo">Anotar um treino já feito</Botao>
    </main>
  )
}

/** Um treino salvo, ou um novo quando `i` é nulo. Nada muda até tocar em salvar. */
export function EditarSessao({ i }: { i: number | null }) {
  const e = useEstado()
  const hoje = dataDe()
  const original = i === null ? null : e.log[i]
  const [s, muda] = useState<Sessao | null>(() => original ?? (i === null ? { d: somar(hoje, -1), tipo: 'livre', nome: 'Treino anotado', cor: 'verde', min: 45, ex: [] } : null))
  const [serie, abre] = useState<[k: number, n: number] | null>(null)
  const [somando, soma] = useState(false)
  if (!s) return <main><h1>Treino não encontrado</h1><a href="#/historico">Ver o histórico</a></main>
  const livre = s.tipo === 'mobilidade'
  const set = (x: Partial<Sessao>) => muda({ ...s, ...x })
  const series = (k: number, f: (l: Serie[]) => Serie[]) => set({ ex: s.ex.map((x, j) => (j === k ? { ...x, s: f(x.s) } : x)) })
  const primeira = (id: string, lo = 10): Serie => { const u = e.log.flatMap((o) => o.ex).filter((x) => x.id === id).at(-1)?.s[0]; return u ? [u[0], u[1]] : [porTempo(ex(id)) ? 30 : lo, e.cargas[id]?.kg ?? 0] }
  const copiar = (d: Dia) => set({ nome: d.nome, cor: d.cor, ex: d.itens.map((o) => ({ id: o.ex, s: Array.from({ length: o.s }, () => primeira(o.ex, o.lo)) })) })
  const cheios = s.ex.filter((x) => x.s.length)
  const salvar = () => {
    guardarSessao(i, { ...s, ex: cheios, ...(i === null && s.nome === 'Treino anotado' && { cor: corDe(cheios.map((x) => x.id)) }) })
    ir('/historico')
  }
  const recordes = original ? recordesDe(e.log.slice(0, i!), original) : []
  const modelos = [...e.plano, ...e.meus].filter((d) => d.itens.length)
  const aberta = serie && s.ex[serie[0]]?.s[serie[1]]
  return (
    <main class="editar">
      <a class="volta" href="#/historico">← Histórico</a>
      <h1>{original ? original.nome : 'Anotar um treino'}</h1>
      {recordes.map((r) => <p key={r.id} class="faixa-aviso"><b>{ex(r.id).n}</b>: {textoRecorde(r.id, r.tipo, r.s)}.</p>)}
      {!original && !s.ex.length && modelos.length > 0 && <><p>Comece por um treino seu ou acrescente os exercícios um a um.</p>
        <div class="fichas" role="group" aria-label="Copiar de um treino">{modelos.map((d, k) => <button key={k} onClick={() => copiar(d)}><i class={`cor ${d.cor}`} />{d.nome}</button>)}</div></>}
      <label class="campo"><span>Nome</span><input value={s.nome} maxLength={40} onInput={(x) => set({ nome: x.currentTarget.value })} /></label>
      <label class="campo"><span>Dia</span><input type="date" value={s.d} max={hoje} onChange={(x) => { const d = x.currentTarget.value; if (d && d <= hoje) set({ d }) }} /></label>
      <Passo rotulo="minutos" valor={s.min} muda={(min) => set({ min: Math.round(min) })} passo={5} min={1} max={600} />
      {s.ex.map((x, k) => <section key={x.id}>
        <h2>{ex(x.id).n}</h2>
        <ul class="linhas">{x.s.map((y, n) => <li key={n}><button class="linha" onClick={() => abre([k, n])}><span>Série {n + 1}</span><em>{textoSerie(x.id, y, livre)}</em></button></li>)}</ul>
        <div class="dupla"><button class="link" onClick={() => series(k, (l) => [...l, l.at(-1) ?? primeira(x.id)])}>Mais uma série</button><button class="link" onClick={() => set({ ex: s.ex.filter((_, j) => j !== k) })}>Tirar exercício</button></div>
      </section>)}
      <Botao leve onClick={() => soma(true)}>Acrescentar exercício</Botao>
      <Botao disabled={!cheios.length || !s.nome.trim()} onClick={salvar}>Salvar treino</Botao>
      {original && <Botao leve href={`#/compartilhar/${i}`}>Compartilhar</Botao>}
      {original && <button class="link" onClick={() => { if (confirm(`Apagar o treino de ${curta(original.d, true)}? A sequência de dias pode mudar.`)) { ir('/historico'); guardarSessao(i, null) } }}>Apagar treino</button>}
      <Folha aberta={!!aberta} fechar={() => abre(null)} titulo={aberta ? `Série ${serie![1] + 1}` : ''}>
        {aberta && <EditaSerie id={s.ex[serie![0]].id} serie={aberta} esforco={e.esforco} salvar={(y) => { series(serie![0], (l) => l.map((o, n) => (n === serie![1] ? y : o))); abre(null) }} apagar={() => { series(serie![0], (l) => l.filter((_, n) => n !== serie![1])); abre(null) }} />}
      </Folha>
      <Folha aberta={somando} fechar={() => soma(false)} titulo="Acrescentar exercício">
        <Busca escolher={(x) => { if (!s.ex.some((o) => o.id === x.id)) set({ ex: [...s.ex, { id: x.id, s: [primeira(x.id)] }] }); soma(false) }} />
      </Folha>
    </main>
  )
}

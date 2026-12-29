import { useState } from 'preact/hooks'
import { comCarga, ex, porTempo } from '../lib/base'
import { passo, type Serie } from '../lib/progresso'
import type { Recorde } from '../lib/treino'
import { Botao, kg, Passo } from './pecas'

export const textoSerie = (id: string, [n, k, rir]: Serie, livre = false) => `${livre || porTempo(ex(id)) ? `${n} s` : k ? `${n} × ${kg(k)}` : n === 1 ? '1 repetição' : `${n} repetições`}${rir === undefined ? '' : `, ${rir === 1 ? 'sobrava 1' : `sobravam ${rir === 4 ? '4 ou mais' : rir}`}`}`
export const textoRecorde = (id: string, tipo: Recorde, s: Serie) => tipo === 'carga' ? `maior carga, ${kg(s[1])}` : tipo === 'forca' ? `mais força, ${textoSerie(id, [s[0], s[1]])}` : porTempo(ex(id)) ? `mais tempo, ${s[0]} s` : `mais repetições, ${s[0]}`

/** Quantas repetições ainda dava. Tocar de novo desmarca. */
export const Esforco = ({ valor, muda }: { valor: number | undefined; muda: (n: number | undefined) => void }) => (<>
  <p class="miudo">Quantas repetições ainda dava?</p>
  <div class="fichas" role="group" aria-label="Quantas repetições ainda dava">{[0, 1, 2, 3, 4].map((n) => <button key={n} aria-pressed={valor === n} onClick={() => muda(valor === n ? undefined : n)}>{n === 4 ? '4 ou mais' : n}</button>)}</div>
</>)

/** Corrigir ou apagar uma série já anotada. */
export function EditaSerie({ id, serie, esforco, salvar, apagar }: { id: string; serie: Serie; esforco: boolean; salvar: (s: Serie) => void; apagar?: () => void }) {
  const e = ex(id)
  const [n, mudaN] = useState(serie[0])
  const [k, mudaK] = useState(serie[1])
  const [rir, mudaRir] = useState(serie[2])
  const tempo = porTempo(e)
  return (
    <div class="pilha">
      <Passo rotulo={tempo ? 'segundos' : 'repetições'} valor={n} muda={mudaN} passo={tempo ? 5 : 1} max={tempo ? 7200 : 200} />
      {(comCarga(e) || k > 0) && <Passo rotulo="quilos" valor={k} muda={mudaK} passo={passo(id)} />}
      {!tempo && (esforco || rir !== undefined) && <Esforco valor={rir} muda={mudaRir} />}
      <Botao disabled={!n} onClick={() => salvar(rir === undefined ? [Math.round(n), k] : [Math.round(n), k, rir])}>Salvar série</Botao>
      {apagar && <button class="link" onClick={apagar}>Apagar série</button>}
    </div>
  )
}

import { useEffect, useState } from 'preact/hooks'
import { useEstado } from '../estado'
import { apagar, guardar, listar, preparar, useUrl, type Midia } from '../lib/midia'
import { dataDe } from '../lib/sequencia'
import { Arquivo, baixar } from '../ui/Arquivo'
import { Botao, curta, Folha, kg } from '../ui/pecas'

const data = (d: string) => `${curta(d)} ${d.slice(0, 4)}`
function Foto({ m, abrir }: { m: Midia; abrir: () => void }) {
  const url = useUrl(m)
  return <button onClick={abrir} aria-label={`Foto de ${curta(m.d, true)}`}>{url && <img src={url} alt="" />}<span>{data(m.d)}</span></button>
}

/** Duas fotos uma sobre a outra; a régua mostra mais de uma ou de outra. */
function Comparar({ antes, depois }: { antes: Midia; depois: Midia }) {
  const a = useUrl(antes), b = useUrl(depois)
  const [corte, muda] = useState(50)
  return (<>
    <div class="comparar" style={{ '--corte': `${corte}%` }}>{b && <img src={b} alt={`Depois, ${curta(depois.d, true)}`} />}{a && <img class="antes" src={a} alt={`Antes, ${curta(antes.d, true)}`} />}<i /></div>
    <label class="regua"><span>{data(antes.d)} à esquerda, {data(depois.d)} à direita</span><input type="range" min={0} max={100} value={corte} aria-label="Quanto mostrar de cada foto" onInput={(x) => muda(x.currentTarget.valueAsNumber)} /></label>
  </>)
}

export function Fotos() {
  const { pesos } = useEstado()
  const [fotos, muda] = useState<Midia[] | null>(null)
  const [aviso, avisa] = useState('')
  const [d, mudaD] = useState(dataDe())
  const [aberta, abre] = useState<Midia | null>(null)
  const [par, mudaPar] = useState<[string, string]>(['', ''])
  const url = useUrl(aberta)
  const carregar = () => listar('fotos').then((l) => muda(l.sort((a, b) => a.d.localeCompare(b.d) || a.id.localeCompare(b.id))), () => { muda([]); avisa('Este navegador não deixou abrir as fotos guardadas. Em janela anônima isso é comum.') })
  useEffect(() => void carregar(), [])
  const somar = async (f: File) => {
    avisa('')
    let m: Midia
    try { m = await preparar(f, `${Date.now()}`, d) } catch (x) { return avisa((x as Error).message) }
    try { await guardar('fotos', m); await carregar() } catch { avisa('A foto não foi guardada. O aparelho pode estar sem espaço.') }
  }
  const peso = (dia: string) => pesos.filter((p) => p.d <= dia).at(-1)
  const lista = fotos ?? []
  const antes = lista.find((m) => m.id === par[0]) ?? lista[0]
  const depois = lista.find((m) => m.id === par[1]) ?? lista[lista.length - 1]
  const escolha = (k: 0 | 1, nome: string, m: Midia) => <label class="campo"><span>{nome}</span><select value={m.id} onChange={(x) => { const v = x.currentTarget.value; mudaPar(k ? [antes.id, v] : [v, depois.id]) }}>{lista.map((o, i) => <option key={o.id} value={o.id}>{data(o.d)}{lista.some((y, j) => j !== i && y.d === o.d) ? `, foto ${i + 1}` : ''}</option>)}</select></label>
  return (
    <main>
      <a class="volta" href="#/estatistica">← Estatística</a>
      <h1>Fotos de progresso</h1>
      <p>Ficam só neste aparelho e não entram no backup. Use a mesma luz, a mesma distância e a mesma pose.</p>
      {aviso && <p class="faixa-aviso" role="status">{aviso}</p>}
      {lista.length > 1 && <><h2>Antes e depois</h2><div class="dupla">{escolha(0, 'Antes', antes)}{escolha(1, 'Depois', depois)}</div><Comparar antes={antes} depois={depois} /></>}
      <h2>Nova foto</h2>
      <label class="campo"><span>Dia da foto</span><input type="date" value={d} max={dataDe()} onChange={(x) => x.currentTarget.value && x.currentTarget.value <= dataDe() && mudaD(x.currentTarget.value)} /></label>
      <Arquivo cheio rotulo="Escolher foto" aceita="image/*" nome="Arquivo de foto" escolher={(f) => void somar(f)} />
      {lista.length > 0 && <><h2>Todas</h2><div class="fotos">{[...lista].reverse().map((m) => <Foto key={m.id} m={m} abrir={() => abre(m)} />)}</div></>}
      <Folha aberta={!!aberta} fechar={() => abre(null)} titulo={aberta ? curta(aberta.d, true) : ''}>
        {aberta && <div class="pilha">
          {url && <img class="foto-grande" src={url} alt={`Foto de ${curta(aberta.d, true)}`} />}
          {peso(aberta.d) && <p>Peso mais próximo antes dela: {kg(peso(aberta.d)!.kg)}.</p>}
          <Botao leve onClick={() => baixar(`foto-${aberta.d}.jpg`, aberta.tipo, aberta.dados)}>Salvar no aparelho</Botao>
          <button class="link" onClick={() => { if (confirm('Apagar esta foto? Não há como recuperar.')) void apagar('fotos', aberta.id).then(() => { abre(null); return carregar() }) }}>Apagar foto</button>
        </div>}
      </Folha>
    </main>
  )
}

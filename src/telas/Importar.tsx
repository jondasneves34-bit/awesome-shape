import { useState } from 'preact/hooks'
import { importar, ineditos, useEstado } from '../estado'
import { ex } from '../lib/base'
import { converter, lerTreinos, parecido, type Lido } from '../lib/planilha'
import { dataDe } from '../lib/sequencia'
import { Arquivo } from '../ui/Arquivo'
import { Botao, Folha, Seletor } from '../ui/pecas'
import { Busca } from './Exercicios'

/** Traz o histórico de outro app. Mostra o que cada nome virou antes de gravar. */
export function Importar({ avisa }: { avisa: (t: string) => void }) {
  const e = useEstado()
  const [lido, le] = useState<Lido | null>(null)
  const [mapa, mudaMapa] = useState<Record<string, string | null>>({})
  const [un, mudaUn] = useState<'kg' | 'lb'>('kg')
  const [nome, escolhe] = useState<string | null>(null)
  const abrir = async (f: File) => {
    const l = lerTreinos(await f.text())
    if (!l) return avisa('Não reconheci este arquivo. Exporte em CSV pelo Strong, Hevy ou FitNotes. Nada mudou.')
    mudaMapa(Object.fromEntries(l.nomes.map((n) => [n, parecido(n)])))
    le(l)
  }
  const prontos = lido ? converter(lido, mapa, un === 'lb').filter((s) => s.d <= dataDe()) : []
  const novos = ineditos(e, prontos)
  // Os sem par vêm primeiro: são os que pedem atenção.
  const nomes = lido ? [...lido.nomes].sort((a, b) => Number(!!mapa[a]) - Number(!!mapa[b])) : []
  return (<>
    <Arquivo rotulo="Trazer do Strong, Hevy ou FitNotes" aceita=".csv,text/csv" nome="Arquivo de outro app" escolher={(f) => void abrir(f)} />
    <Folha aberta={!!lido} fechar={() => { le(null); escolhe(null) }} titulo={nome ? 'Qual é este?' : 'Conferir antes de trazer'}>
      {lido && (nome ? <><p>{nome}</p><button class="link" onClick={() => { mudaMapa({ ...mapa, [nome]: null }); escolhe(null) }}>Deixar de fora</button><Busca escolher={(x) => { mudaMapa({ ...mapa, [nome]: x.id }); escolhe(null) }} /></> : <div class="pilha">
        <p>{novos.length} {novos.length === 1 ? 'treino entra' : 'treinos entram'}{prontos.length > novos.length ? ` e ${prontos.length - novos.length} já estavam aqui` : ''}. Confira os pares e toque no que estiver errado.</p>
        {lido.perdidas > 0 && <p class="miudo">{lido.perdidas} {lido.perdidas === 1 ? 'linha sem data, repetições ou tempo ficou' : 'linhas sem data, repetições ou tempo ficaram'} de fora.</p>}
        {lido.semUnidade && <Seletor rotulo="Unidade do arquivo" valor={un} muda={mudaUn} opcoes={[['kg', 'Quilos'], ['lb', 'Libras']]} />}
        <ul class="linhas">{nomes.map((n) => <li key={n}><button class="linha" onClick={() => escolhe(n)}><span>{n}</span><em>{mapa[n] ? ex(mapa[n]).n : 'Escolher'}</em></button></li>)}</ul>
        <Botao disabled={!novos.length} onClick={() => { importar(novos); le(null); avisa(`${novos.length} ${novos.length === 1 ? 'treino trazido' : 'treinos trazidos'}. Veja no Histórico.`) }}>Trazer {novos.length} {novos.length === 1 ? 'treino' : 'treinos'}</Botao>
      </div>)}
    </Folha>
  </>)
}

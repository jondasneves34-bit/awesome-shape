import type { ComponentChildren } from 'preact'
import { useState } from 'preact/hooks'
import { EMBLEMAS, feitos, mudar, sequencia, useEstado, type Estado } from '../estado'
import { comCarga, ex } from '../lib/base'
import { andamento, TEXTO } from '../lib/desafios'
import { fadiga, fadigaPlanejada, forca, forcaPlanejada, kgDe, seriesFeitas, seriesPlanejadas, tempos } from '../lib/numeros'
import { curva, marcas } from '../lib/treino'
import { barrasFechadas, corrente, dataDe, diaSemana, somar } from '../lib/sequencia'
import { Boneco } from '../ui/Boneco'
import { Curva } from '../ui/Curva'
import { Emblema } from '../ui/Emblema'
import { Fogo } from '../ui/Fogo'
import { Botao, Seletor, curta, Folha, kg, relogio } from '../ui/pecas'
import { Peso } from './Peso'
import { Volume } from './Plano'

type P = { e: Estado; hoje: string }
const Escolha = ({ rotulo, opcoes, valor, muda }: { rotulo: string; opcoes: string[]; valor: number; muda: (i: number) => void }) => (
  <Seletor rotulo={rotulo} valor={String(valor)} muda={(i) => muda(Number(i))} opcoes={opcoes.map((o, i) => [String(i), o] as const)} />
)

function Chama({ e, hoje }: P) {
  const atual = sequencia(e, hoje)
  const seq = atual.length
  const f = feitos(e)
  return (<>
    <div class="chama-grande">
      <Fogo dias={seq || 1} aceso={seq > 0} tamanho={150} />
      <p><strong>{seq}</strong>{seq === 1 ? 'dia seguido' : 'dias seguidos'}</p>
    </div>
    <ol class="fogos">{Array.from({ length: 7 }, (_, i) => somar(hoje, i - 6)).map((d) => {
      const fez = f.includes(d)
      const vivo = atual.includes(d)
      const nome = new Date(`${d}T12:00`).toLocaleDateString('pt-BR', { weekday: 'long' })
      return <li key={d}><span class="vaso">{fez ? <Fogo dias={corrente({ feitos: f, seguros: e.seguros }, d).length} aceso={vivo} tamanho={52} /> : <i class={d < hoje ? 'cinza' : ''} />}</span><b aria-hidden="true">{nome.slice(0, 3)}</b><span class="so-leitor">{nome}: {fez ? (vivo ? 'feito, chama acesa' : 'feito, chama apagada') : d < hoje ? 'sem treino' : 'hoje, por fazer'}</span></li>
    })}</ol>
    <p>{seq >= 7 ? 'Chama no máximo. Ela segue assim a cada novo dia.' : seq ? `Mais ${7 - seq} ${seq === 6 ? 'dia' : 'dias'} e ela chega ao tamanho máximo.` : e.log.length ? 'A chama apagou. O próximo dia que você fizer acende de novo.' : 'Faça o primeiro dia para acender a chama.'}</p>
  </>)
}

function Emblemas({ e, hoje }: P) {
  const melhor = Math.max(e.recorde, sequencia(e, hoje).length)
  const proximo = EMBLEMAS.find((x) => x.dias > melhor)
  return (<>
    <ul class="emblemas">{EMBLEMAS.map((x) => <li key={x.dias} class={x.dias <= melhor ? 'tem' : ''}><Emblema dias={x.dias} tem={x.dias <= melhor} /><b>{x.nome}</b><span>{x.dias <= melhor ? x.desc : `${x.dias} dias seguidos`}</span></li>)}</ul>
    <p>{proximo ? `Faltam ${proximo.dias - sequencia(e, hoje).length} dias seguidos para ${proximo.nome}.` : 'Você tem todos. Nenhuma forja vai além desta.'}</p>
  </>)
}

function Mes({ e }: P) {
  const lista = e.desafios?.lista ?? []
  const feitosN = lista.filter((d) => andamento(e, d) >= d.meta)
  const faltam = lista.filter((d) => !feitosN.includes(d))
  return (<>
    <dl class="numeros"><div><dt>concluídos</dt><dd>{feitosN.length}</dd></div><div><dt>{faltam.length === 1 ? 'falta' : 'faltam'}</dt><dd>{faltam.length}</dd></div></dl>
    <div class="partes" aria-hidden="true">{lista.map((_, i) => <i key={i} class={i < feitosN.length ? 'ok' : ''} />)}</div>
    {faltam.length > 0 && <p>Mais perto de fechar: {[...faltam].sort((a, b) => andamento(e, b) / b.meta - andamento(e, a) / a.meta).slice(0, 1).map((d) => TEXTO[d.id](d).toLowerCase())}. Veja todos na aba <a href="#/">Casa</a>.</p>}
  </>)
}

/** Verde mais forte para mais peso no dia. Quem treina sem carga é medido em séries. */
function Atividade({ e, hoje }: P) {
  const [ano, mudaAno] = useState(0)
  const [mes, mudaMes] = useState(hoje.slice(0, 7))
  const [dia, escolhe] = useState(hoje)
  const por = new Map<string, { kg: number; series: number; min: number; nomes: string[] }>()
  for (const s of e.log) {
    const o = por.get(s.d) ?? { kg: 0, series: 0, min: 0, nomes: [] }
    por.set(s.d, { kg: o.kg + kgDe(s), series: o.series + s.ex.reduce((t, x) => t + x.s.length, 0), min: o.min + s.min, nomes: [...o.nomes, s.nome] })
  }
  const pesa = [...por.values()].some((x) => x.kg > 0)
  const valor = (d: string) => { const x = por.get(d); return x ? (pesa ? x.kg : x.series) : -1 }
  const max = Math.max(1, ...[...por.keys()].map(valor))
  const nivel = (d: string) => { const v = valor(d); return v < 0 ? 0 : Math.max(1, Math.ceil((v / max) * 4)) }
  const diasDe = (m: string) => Array.from({ length: new Date(+m.slice(0, 4), +m.slice(5), 0).getDate() }, (_, i) => `${m}-${String(i + 1).padStart(2, '0')}`)
  const outro = (n: number, de = mes) => { const [a, m] = de.split('-').map(Number); return dataDe(new Date(a, m - 1 + n, 1, 12)).slice(0, 7) }
  const nomeMes = (m: string, o: 'long' | 'short') => new Date(`${m}-15T12:00`).toLocaleDateString('pt-BR', { month: o }).replace('.', '')
  const doze = Array.from({ length: 12 }, (_, i) => outro(i - 11, hoje.slice(0, 7)))
  const doPeriodo = [...por].filter(([d]) => (ano ? d >= doze[0] : d.startsWith(mes)))
  const total = doPeriodo.reduce((t, [, x]) => t + (pesa ? x.kg : x.series), 0)
  const visto = por.get(dia)
  return (<>
    <Escolha rotulo="Período" opcoes={['Mês', 'Ano']} valor={ano} muda={mudaAno} />
    {ano ? (
      <div class="ano">{doze.map((m) => {
        const n = diasDe(m).filter((d) => por.has(d)).length
        return <button key={m} aria-label={`${nomeMes(m, 'long')} de ${m.slice(0, 4)}: ${n} ${n === 1 ? 'dia' : 'dias'}`} onClick={() => { mudaMes(m); mudaAno(0) }}><span>{nomeMes(m, 'short')}</span><div>{diasDe(m).map((d) => <i key={d} class={`n${nivel(d)}`} />)}</div><b>{n}</b></button>
      })}</div>
    ) : (<>
      <div class="troca-mes"><button aria-label="Mês anterior" onClick={() => mudaMes(outro(-1))}>‹</button><b>{nomeMes(mes, 'long')} {mes.slice(0, 4)}</b><button aria-label="Próximo mês" disabled={mes >= hoje.slice(0, 7)} onClick={() => mudaMes(outro(1))}>›</button></div>
      <div class="mes">
        {['S', 'T', 'Q', 'Q', 'S', 'S', 'D'].map((l, i) => <span key={i} aria-hidden="true">{l}</span>)}
        {Array.from({ length: (diaSemana(`${mes}-01`) + 6) % 7 }, (_, i) => <span key={`v${i}`} />)}
        {diasDe(mes).map((d) => <button key={d} class={`n${nivel(d)}`} aria-pressed={d === dia} disabled={!por.has(d)} aria-label={`${curta(d, true)}${por.has(d) ? ', treinado' : ''}`} onClick={() => escolhe(d)}><i /><span>{+d.slice(8)}</span></button>)}
      </div>
      {visto && dia.startsWith(mes) && <p class="visto" aria-live="polite"><b>{curta(dia, true)}</b>: {visto.nomes.join(' e ')}, {visto.min} min, {visto.kg ? `${visto.kg.toLocaleString('pt-BR')} kg levantados` : `${visto.series} séries`}.</p>}
    </>)}
    <p class="miudo escala">{doPeriodo.length} {doPeriodo.length === 1 ? 'dia' : 'dias'}, {total.toLocaleString('pt-BR')} {pesa ? 'kg' : 'séries'}. <span aria-hidden="true">Menos {[1, 2, 3, 4].map((n) => <i key={n} class={`n${n}`} />)} mais</span></p>
  </>)
}

const MEDIDAS = ['Séries', 'Fadiga', 'Força']
function Musculos({ e, hoje }: P) {
  const [plano, mudaPlano] = useState(0)
  const [medida, mudaMedida] = useState(0)
  const [todos, abre] = useState(false)
  const v = [[seriesFeitas, seriesPlanejadas], [fadiga, fadigaPlanejada], [forca, forcaPlanejada]][medida][plano](e, hoje)
  const max = [10, 100, Math.max(1, ...Object.values(v))][medida]
  const texto = [
    ['Séries dos últimos 7 dias.', 'Séries marcadas para os próximos 7 dias.'],
    ['Estimativa do cansaço de agora: sobe com as séries e cai pela metade a cada 36 horas.', 'O ponto mais alto de cansaço nos próximos 7 dias, se você cumprir o plano.'],
    ['Maior carga estimada para uma repetição, nos últimos 30 dias.', 'A força que as próximas cargas do seu plano pedem.'],
  ][medida][plano]
  const n = Object.keys(v).length
  return (<>
    <Escolha rotulo="Quando" opcoes={['Concluídos', 'Planejados']} valor={plano} muda={mudaPlano} />
    <Escolha rotulo="Medida" opcoes={MEDIDAS} valor={medida} muda={mudaMedida} />
    <Boneco sexo={e.perfil!.sexo} forca={Object.fromEntries(Object.entries(v).map(([m, x]) => [m, Math.min(1, x / max)]))} rotulo={`Corpo com os músculos pintados por ${MEDIDAS[medida].toLowerCase()}. Os números estão na lista.`} />
    <p>{texto}{medida === 0 && ' A linha marca 10, referência para ganhar músculo. Série indireta conta metade.'}</p>
    {n ? <Volume v={v} meta={medida === 0 ? 10 : undefined} topo={medida === 1 ? 100 : 0} sufixo={['', '%', ' kg'][medida]} mostra={todos ? 99 : 6} />
      : <p class="vazio">{medida === 2 ? 'Registre séries com peso, de até 12 repetições, para ver sua força aqui.' : plano ? 'Nada marcado para os próximos dias. Planeje na aba Plano.' : 'Aparece depois do seu próximo treino.'}</p>}
    {n > 6 && <button class="link" onClick={() => abre(!todos)}>{todos ? 'Mostrar menos' : `Ver os ${n} músculos`}</button>}
  </>)
}

function Tempo({ e, hoje }: P) {
  const [todos, abre] = useState(false)
  const t = tempos(e, hoje)
  if (!t) return <p class="vazio">Conclua um treino para ver quanto tempo você leva.</p>
  return (<>
    <dl class="numeros"><div><dt>min por sessão</dt><dd>{t.sessao}</dd></div>{t.serie > 0 && <div><dt>por série</dt><dd>{relogio(t.serie)}</dd></div>}</dl>
    <p>Média de {t.sessoes} {t.sessoes === 1 ? 'treino' : 'treinos'} nos últimos 30 dias. O tempo de cada exercício vai de uma série marcada até a outra.</p>
    {t.porEx.length > 0 && <ul class="linhas">{t.porEx.slice(0, todos ? 99 : 5).map((x) => <li key={x.id}><a href={`#/ex/${x.id}`}>{ex(x.id).n}</a><span><b>{relogio(x.seg)}</b> ({relogio(x.serie)} por série)</span></li>)}</ul>}
    {t.porEx.length > 5 && <button class="link" onClick={() => abre(!todos)}>{todos ? 'Mostrar menos' : `Ver os ${t.porEx.length} exercícios`}</button>}
  </>)
}

const Recordes = ({ e, hoje }: P) => { const seq = sequencia(e, hoje).length; return (
  <dl class="numeros">
    <div><dt>recorde de dias</dt><dd>{Math.max(seq, e.recorde)}</dd></div><div><dt>barras fechadas</dt><dd>{barrasFechadas(feitos(e), e.seguros)}</dd></div>
    <div><dt>treinos</dt><dd>{e.log.filter((s) => s.tipo !== 'mobilidade').length}</dd></div><div><dt>presilhas</dt><dd>{e.presilhas} de 2</dd></div>
  </dl>) }

function Cargas({ e }: P) {
  const cargas = new Map<string, number[]>()
  for (const s of e.log) for (const x of s.ex) if (comCarga(ex(x.id))) { const m = Math.max(...x.s.map((y) => y[1])); if (m > 0) cargas.set(x.id, [...(cargas.get(x.id) ?? []), m]) }
  const lista = [...cargas].filter(([, v]) => v.length > 1).sort((a, b) => b[1].length - a[1].length).slice(0, 8)
  return lista.length ? <ul class="linhas">{lista.map(([id, v]) => <li key={id}><a href={`#/ex/${id}`}>{ex(id).n}</a><span>{kg(v[0])} → <b>{kg(v[v.length - 1])}</b></span></li>)}</ul> : <p class="vazio">Aparece quando você repetir um exercício com peso.</p>
}

/** Os exercícios com mais força estimada e quanto isso é do peso do corpo. */
function Marcas({ e }: P) {
  const corpo = e.pesos[e.pesos.length - 1]?.kg
  const lista = [...new Set(e.log.flatMap((s) => s.ex.map((x) => x.id)))].map((id) => [id, marcas(e.log, id)] as const).filter(([, m]) => m.kg > 0).sort((a, b) => b[1].rm - a[1].rm || b[1].kg - a[1].kg).slice(0, 8)
  if (!lista.length) return <p class="vazio">Aparece depois do seu primeiro exercício com peso.</p>
  const [id] = lista.map(([i]) => [i, curva(e.log, i).pontos] as const).sort((a, b) => b[1].length - a[1].length)[0]
  const { pontos } = curva(e.log, id)
  return (<>
    {pontos.length > 1 && <><p><b>{ex(id).n}</b>, força estimada</p><Curva pontos={pontos} texto={kg} rotulo={`Força estimada em ${ex(id).n}`} /></>}
    <ul class="linhas">{lista.map(([i, m]) => <li key={i}><a href={`#/ex/${i}`}>{ex(i).n}</a><span><b>{kg(m.kg)}</b>{corpo ? `, ${Math.round((m.kg / corpo) * 100)}% do corpo` : ''}</span></li>)}</ul>
    {!corpo && <p class="miudo">Registre seu peso em Peso e meta para comparar a carga com o corpo.</p>}
  </>)
}

function Total({ e, hoje }: P) {
  const total = Math.round(e.log.reduce((t, s) => t + kgDe(s), 0))
  const mes = Math.round(e.log.filter((s) => s.d.startsWith(hoje.slice(0, 7))).reduce((t, s) => t + kgDe(s), 0))
  // Em toneladas a partir de 10 mil quilos, para o número caber.
  const texto = (n: number) => (n >= 10000 ? (n / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) : n.toLocaleString('pt-BR'))
  const un = (n: number) => (n >= 10000 ? 'toneladas' : 'kg')
  return total ? <dl class="numeros"><div><dt>{un(total)} na vida</dt><dd>{texto(total)}</dd></div><div><dt>{un(mes)} neste mês</dt><dd>{texto(mes)}</dd></div></dl> : <p class="vazio">Soma o peso de todas as repetições, desde o primeiro treino com carga.</p>
}

/** Quadros disponíveis, na ordem da tela. Os visíveis ficam em `quadros`; os três últimos começam ocultos. */
const TODOS: [string, string, (p: P) => ComponentChildren][] = [
  ['fogo', 'Sua semana', Chama], ['emblemas', 'Emblemas', Emblemas], ['desafios', 'Desafios do mês', Mes], ['atividade', 'Atividade', Atividade],
  ['musculos', 'Músculos', Musculos], ['tempo', 'Tempo de treino', Tempo], ['recordes', 'Recordes', Recordes], ['cargas', 'Evolução das cargas', Cargas], ['marcas', 'Cargas máximas', Marcas], ['total', 'Total levantado', Total], ['peso', 'Peso e meta', () => <Peso />],
]

export function Estatistica() {
  const e = useEstado()
  const [folha, abre] = useState(false)
  const hoje = dataDe()
  const alterna = (id: string) => mudar((s) => ({ quadros: s.quadros.includes(id) ? s.quadros.filter((q) => q !== id) : [...s.quadros, id] }))
  const visiveis = TODOS.filter(([id]) => e.quadros.includes(id))
  return (
    <main class="estatistica">
      <header class="cabeca"><h1>Estatística</h1><a href="#/ajustes">Ajustes</a></header>
      {visiveis.map(([id, nome, Q]) => id === 'peso' ? <Peso key={id} /> : <section key={id} class="quadro"><h2>{nome}</h2><Q e={e} hoje={hoje} /></section>)}
      {!visiveis.length && <p>Você ocultou todos os quadros.</p>}
      <Botao leve onClick={() => abre(true)}>Personalizar quadros</Botao>
      <Botao leve href="#/historico">Histórico de treinos</Botao>
      <Botao leve href="#/fotos">Fotos de progresso</Botao>
      <Folha aberta={folha} fechar={() => abre(false)} titulo="O que mostrar">
        <div class="lista-marca">{TODOS.map(([id, nome]) => <label key={id} class="marca"><input type="checkbox" checked={e.quadros.includes(id)} onChange={() => alterna(id)} />{nome}</label>)}</div>
        <Botao onClick={() => abre(false)}>Pronto</Botao>
      </Folha>
    </main>
  )
}

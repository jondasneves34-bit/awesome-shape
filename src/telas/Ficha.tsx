import { useMemo, useState } from 'preact/hooks'
import { mudar, usarPlano, useEstado } from '../estado'
import { lerArquivo, lerGoogle, lerTexto, planilhaDoGoogle, type Folha as Aba } from '../lib/arquivos'
import { comCarga, ex, incomoda, porTempo, semAcento } from '../lib/base'
import { encaixar, interpretar, itemDe, montarFicha, palpite, type Ficha as Lida, type Linha } from '../lib/ficha'
import { mover } from '../lib/agenda'
import { dataDe } from '../lib/sequencia'
import { desempacotar } from '../lib/planilha'
import { Arquivo } from '../ui/Arquivo'
import { Botao, curta, EscolheDia, faixa, Folha, kg, Passo } from '../ui/pecas'
import { Busca } from './Exercicios'

const ACEITA = '.pdf,.docx,.xlsx,.xlsm,.csv,.tsv,.txt,.json,image/*,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv,text/plain'
/** O mesmo nome aparece em várias semanas: corrigir uma vez vale para todas. */
const chave = (l: Linha) => semAcento(l.nome).replace(/\s+/g, ' ').trim()
type Pares = Record<string, { id: string | null; certo: boolean }>

/** Traz um treino pronto de PDF, Word, Excel, Google Sheets, foto ou texto. A pessoa confere antes de gravar. */
export function Ficha() {
  const e = useEstado()
  const p = e.perfil!
  const [texto, escreve] = useState('')
  const [lendo, le] = useState('')
  const [aviso, avisa] = useState('')
  const [ficha, mudaFicha] = useState<Lida | null>(null)
  const [pares, mudaPares] = useState<Pares>({})
  const [aberto, abre] = useState<[number, number] | null>(null)
  const [buscando, busca] = useState(false)
  const [fim, acaba] = useState<'plano' | 'meus' | null>(null)

  const receber = async (f: () => Promise<Aba[]> | Aba[]) => {
    avisa(''); acaba(null); le('Lendo.')
    try {
      const lida = interpretar(await f(), p.dias)
      if (!lida.dias.length) return avisa('Não achei exercícios com séries e repetições. Se for foto, tire de perto, reta e com boa luz. Você também pode colar o texto.')
      mudaPares(Object.fromEntries(lida.dias.flatMap((d) => d.linhas.map((l) => { const { id, nota } = palpite(l.nome); return [chave(l), { id, certo: nota >= 0.6 }] }))))
      mudaFicha(lida)
      scrollTo(0, 0)
    } catch (x) {
      avisa(x instanceof Error && /[ãçéí]|\. /.test(x.message) ? x.message : 'Não consegui ler este arquivo. Confira a internet na primeira vez, ou tente outro formato.')
    } finally { le('') }
  }
  const arquivo = async (f: File) => {
    const dias = /\.json$/i.test(f.name) ? desempacotar(await f.text()) : null
    if (!dias) return receber(() => lerArquivo(f, le))
    avisa(''); acaba(null)
    mudaPares(Object.fromEntries(dias.flatMap((d) => d.itens.map((x) => [semAcento(ex(x.ex).n), { id: x.ex, certo: true }]))))
    mudaFicha({ dias: dias.map((d) => ({ nome: d.nome, quando: d.quando, linhas: d.itens.map((x) => ({ nome: ex(x.ex).n, s: x.s, lo: x.lo, hi: x.hi, tempo: porTempo(ex(x.ex)), kg: null, r: x.r, sup: x.sup })) })) })
  }
  const colar = () => { const id = planilhaDoGoogle(texto); void receber(() => (id ? lerGoogle(id) : lerTexto(texto))) }

  const { dias, cargas } = useMemo(() => (ficha ? montarFicha(ficha, (i, k) => pares[chave(ficha.dias[i].linhas[k])]?.id ?? null, p) : { dias: [], cargas: {} }), [ficha, pares, p])
  const total = dias.reduce((t, d) => t + d.itens.length, 0)
  const duvidas = ficha ? Object.values(pares).filter((x) => !x.certo).length : 0
  const doi = dias.some((d) => d.itens.some((i) => incomoda(ex(i.ex), p.dores)))
  const salvar = (onde: 'plano' | 'meus') => {
    if (onde === 'plano') usarPlano(dias, cargas, ficha!.inicio)
    else mudar((s) => ({ meus: [...s.meus, ...dias], cargas: { ...Object.fromEntries(Object.entries(cargas).map(([id, k]) => [id, { kg: k, falhas: 0 }])), ...s.cargas } }))
    mudaFicha(null); escreve(''); acaba(onde); scrollTo(0, 0)
  }
  const linha = aberto && ficha ? ficha.dias[aberto[0]].linhas[aberto[1]] : null
  const par = linha ? pares[chave(linha)] : null
  const fechar = () => { if (linha && par?.id) mudaPares({ ...pares, [chave(linha)]: { ...par, certo: true } }); abre(null); busca(false) }
  const mudaLinha = (x: Partial<Linha>) => mudaFicha((f) => ({ ...f, dias: f!.dias.map((d, i) => (i !== aberto![0] ? d : { ...d, linhas: d.linhas.map((l, k) => (k === aberto![1] ? { ...l, ...x } : l)) })) }))
  const semanas = ficha ? Math.max(0, ...ficha.dias.flatMap((d) => (d.quando ?? []).map(([s]) => s))) : 0
  const fixo = !!ficha?.dias.some((d) => d.quando?.length)
  /** Escolher o dia de um treino põe todos no calendário; tirar o dia devolve todos à fila. */
  const mudaDia = (i: number, k: number, para: number | null) => mudaFicha((f) => {
    if (para === null) return { dias: f!.dias.map(({ quando: _, ...d }) => d) }
    if (fixo) return { ...f, dias: mover(f!.dias, i, k, para) }
    const novos = f!.dias.map((d, n) => ({ ...d, quando: n === i ? [[0, para] as [number, number]] : undefined }))
    if (novos.length <= 7) encaixar(novos, p.dias)
    return { ...f, dias: novos }
  })
  const item = linha && par?.id ? itemDe(linha, par.id, p) : null

  if (p.restrito) return <main><a class="volta" href="#/">← Casa</a><h1>Importar um treino</h1><p class="alerta">O treino de força está guardado até a liberação do seu médico. Quando tiver, avise em <a href="#/ajustes">Ajustes</a>.</p></main>
  return (
    <main class="importar">
      <a class="volta" href="#/">← Casa</a>
      <h1>{ficha ? 'Confira seu treino' : 'Importar um treino'}</h1>
      {fim && <><p class="faixa-aviso" role="status">{fim === 'plano' ? 'Pronto. Este é o seu plano agora, e ele evolui com você.' : 'Pronto. Está em Plano, Montados por você.'}</p><Botao href="#/plano">Ver no plano</Botao></>}
      {aviso && <p class="alerta" role="alert">{aviso}</p>}
      {!ficha ? <>
        <p>Já tem uma ficha pronta? Traga como estiver: PDF, Word, Excel, Google Sheets ou foto, com um treino, a semana ou o mês inteiro. Você confere tudo antes de salvar.</p>
        {lendo ? <p class="faixa-aviso" role="status">{lendo}</p> : <>
          <Arquivo cheio rotulo="Escolher arquivo ou foto" aceita={ACEITA} nome="Arquivo do treino" escolher={(f) => void arquivo(f)} />
          <Arquivo camera rotulo="Fotografar a ficha" aceita="image/*" nome="Foto do treino" escolher={(f) => void arquivo(f)} />
          <label class="campo"><span>Ou cole o texto, ou o link do Google Sheets</span><textarea rows={5} maxLength={20000} value={texto} placeholder={'Segunda: Peito\nSupino reto 4x10 40 kg\nPrancha 3x30s'} onInput={(x) => escreve(x.currentTarget.value)} /></label>
          <Botao leve disabled={!texto.trim()} onClick={colar}>Ler texto ou link</Botao>
        </>}
        <p class="miudo">O arquivo é lido no seu aparelho e não vai para nenhum servidor nosso. O link busca a planilha direto no Google, e ela precisa estar aberta para "Qualquer pessoa com o link". Letra de mão costuma falhar.</p>
      </> : <>
        <p>{ficha.dias.length} {ficha.dias.length === 1 ? 'treino' : 'treinos'}, {total} {total === 1 ? 'exercício' : 'exercícios'}. {duvidas ? `Toque ${duvidas === 1 ? 'no marcado' : `nos ${duvidas} marcados`} para conferir.` : 'Toque em um para corrigir.'}</p>
        <p>{semanas > 1 ? `São ${semanas} semanas, ${ficha.inicio && ficha.inicio > dataDe() ? `começando em ${curta(ficha.inicio, true)}` : 'começando nesta'}. Depois da última, volta para a primeira.` : fixo ? 'Cada treino fica no dia dele, toda semana.' : 'A ficha não diz os dias. Os treinos seguem em fila, nos dias em que você treina.'}</p>
        {ficha.dias.map((d, i) => { const vistos = new Set<string>(); const s = d.quando?.[0]?.[0]; return <section key={i}>{semanas > 0 && s !== ficha.dias[i - 1]?.quando?.[0]?.[0] && <h2 class="semana-n">{s ? `Semana ${s}` : 'Toda semana'}</h2>}{semanas > 0 ? <h3>{d.nome}</h3> : <h2>{d.nome}</h2>}
          {(fixo || ficha.dias.length <= 7) && <div class="dias-fixos">{(d.quando?.length ? d.quando : [null]).map((q, k) => <EscolheDia key={k} rotulo={`Dia de ${d.nome}${q?.[0] ? `, semana ${q[0]}` : ''}`} valor={q ? q[1] : null} fila={semanas === 0} muda={(x) => mudaDia(i, k, x)} />)}</div>}
          <ul class="linhas">{d.linhas.map((l, k) => {
          const x = pares[chave(l)]
          const it = x.id ? itemDe(l, x.id, p) : null
          const repete = !!x.id && vistos.has(x.id)
          if (x.id) vistos.add(x.id)
          return <li key={k}><button class={`linha ${x.certo ? '' : 'duvida'}`} onClick={() => abre([i, k])}><span>{x.id ? ex(x.id).n : l.nome}<small>{!x.id ? (x.certo ? 'Fica de fora' : 'Não reconheci. Escolher') : repete ? 'Repetido neste treino, entra uma vez' : !x.certo ? `Confira: na ficha está "${l.nome}"` : ''}</small></span>
            {it && <em>{it.s} × {faixa(it.lo, it.hi, porTempo(ex(it.ex)))}{l.kg && comCarga(ex(it.ex)) ? `, ${kg(l.kg)}` : ''}</em>}</button></li> })}</ul></section> })}
        {doi && <p class="alerta">Há exercício que costuma irritar uma região que você marcou. Troque ou tire se incomodar.</p>}
        <Botao disabled={!total} onClick={() => salvar('plano')}>Usar como meu plano</Botao>
        <Botao leve disabled={!total} onClick={() => salvar('meus')}>Só guardar</Botao>
        <p class="miudo">Ao usar, o plano atual continua guardado. O que a ficha não diz, como descanso, o app completa.</p>
        <button class="link" onClick={() => mudaFicha(null)}>Escolher outro arquivo</button>
      </>}
      <Folha aberta={!!linha} fechar={fechar} titulo={par?.id ? ex(par.id).n : 'Qual é este?'}>
        {linha && par && <div class="pilha">
          <p>Na ficha: {linha.nome}</p>
          {buscando || !par.id
            ? <Busca escolher={(x) => { mudaPares({ ...pares, [chave(linha)]: { id: x.id, certo: true } }); busca(false) }} />
            : item && <>
              <Passo rotulo="séries" valor={item.s} muda={(s) => mudaLinha({ s })} min={1} max={8} />
              <Passo rotulo={porTempo(ex(item.ex)) ? 'segundos no máximo' : 'repetições no máximo'} valor={item.hi} muda={(hi) => mudaLinha({ hi, lo: Math.min(item.lo, hi), tempo: porTempo(ex(item.ex)) })} min={1} max={porTempo(ex(item.ex)) ? 3600 : 100} passo={porTempo(ex(item.ex)) ? 5 : 1} />
              {comCarga(ex(item.ex)) && <Passo rotulo="quilos" valor={linha.kg ?? 0} muda={(k) => mudaLinha({ kg: k || null })} passo={2.5} max={600} />}
              <Botao onClick={fechar}>Está certo</Botao>
              <Botao leve onClick={() => busca(true)}>É outro exercício</Botao>
            </>}
          <button class="link" onClick={() => { mudaPares({ ...pares, [chave(linha)]: { id: null, certo: true } }); abre(null); busca(false) }}>Deixar de fora</button>
        </div>}
      </Folha>
    </main>
  )
}

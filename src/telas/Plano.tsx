import { ligado } from '../lib/amigos'
import { useMemo, useState } from 'preact/hooks'
import { comecar, mudar, usarPlano, useEstado } from '../estado'
import { mover as trocarDia, previstos, regioes, semana, semanaDoCiclo, semanaLeve, semanasDo, sugerir, temDiaFixo, type Previsto } from '../lib/agenda'
import { ex, MUSCULOS, porTempo } from '../lib/base'
import { AQUECE, equivalentes, minutosDe, minutosDia, modelo, prescrever, PRONTOS, type Cor, type Dia } from '../lib/plano'
import { desempacotar, empacotar } from '../lib/planilha'
import { dataDe } from '../lib/sequencia'
import { Arquivo, baixar } from '../ui/Arquivo'
import { Botao, EscolheDia, Seletor, faixa, Folha, ir, longa, Passo } from '../ui/pecas'
import { Enviar } from './Amigos'
import { Busca } from './Exercicios'

type Lista = 'plano' | 'meus'

/** Barras por músculo. `meta` desenha a linha de referência; `mostra` limita quantas aparecem. */
export function Volume({ v, meta, topo = 0, sufixo = '', mostra = 99 }: { v: Record<string, number>; meta?: number; topo?: number; sufixo?: string; mostra?: number }) {
  const linhas = Object.entries(v).filter(([m]) => m in MUSCULOS).sort((a, b) => b[1] - a[1])
  const max = Math.max(topo || (meta ?? 0) * 1.5, ...linhas.map(([, n]) => n))
  return (
    <div class={`volume ${meta ? '' : 'livre'}`} style={{ '--meta': `${((meta ?? 0) / max) * 100}%` }}>
      {linhas.slice(0, mostra).map(([m, n]) => <div key={m}><span>{MUSCULOS[m]}</span><div><i style={{ width: `${(n / max) * 100}%` }} /></div><b>{n.toLocaleString('pt-BR')}{sufixo}</b></div>)}
    </div>
  )
}

const Lua = () => <svg class="lua" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z" /></svg>
const quantos = (d: Dia) => `${d.itens.length} ${d.itens.length === 1 ? 'exercício' : 'exercícios'}`

/** Escolher algo para um dia livre, ou ver e tirar o que já foi marcado. */
function Planejar({ data, hoje, fechar }: { data: string; hoje: string; fechar: () => void }) {
  const e = useEstado()
  const marcado = e.agenda[data]
  const ideias = useMemo(() => sugerir(e, data, hoje), [data])
  const lista = (d: Dia) => <ul class="linhas">{d.itens.map((i) => <li key={i.ex}><a href={`#/ex/${i.ex}`}>{ex(i.ex).n}</a><span>{i.s > 1 && `${i.s} × `}{faixa(i.lo, i.hi, porTempo(ex(i.ex)) || i.r === 0)}</span></li>)}</ul>
  const marcar = (d: Dia) => { mudar((s) => ({ agenda: { ...s.agenda, [data]: d } })); fechar() }
  const tirar = () => { mudar((s) => { const { [data]: _, ...agenda } = s.agenda; return { agenda } }); fechar() }
  if (marcado) return <><p>{marcado.nome}: {quantos(marcado)}, {minutosDia(marcado)} minutos.</p>{lista(marcado)}<Botao leve onClick={tirar}>Tirar deste dia</Botao></>
  const outros = e.perfil!.restrito ? [] : [...e.meus, ...e.plano].filter((d) => d.itens.length)
  return (<>
    <p>Sugestões para você neste dia, pensando no treino da véspera, no do dia seguinte e no que falta na sua semana.</p>
    {ideias.map(({ dia, porque }, i) => (
      <details key={dia.nome} class="ideia" open={i === 0}>
        <summary><b>{dia.nome}</b><span>{quantos(dia)}, {minutosDia(dia)} min</span></summary>
        <p>{porque}</p>{lista(dia)}
        <Botao onClick={() => marcar(dia)}>Marcar {dia.nome.toLowerCase()}</Botao>
      </details>
    ))}
    {outros.length > 0 && <><h3>Ou um treino que você já tem</h3><ul class="linhas">{outros.map((d, i) => <li key={i}><button class="linha" onClick={() => marcar(d)}><span>{d.nome}</span><em>{quantos(d)}</em></button></li>)}</ul></>}
  </>)
}

function DiaDaSemana({ d, hoje, x, abrir }: { d: string; hoje: string; x?: Previsto; abrir: () => void }) {
  const e = useEstado()
  const feitas = e.log.filter((s) => s.d === d)
  const treino = feitas.find((s) => s.tipo !== 'mobilidade')
  const quando = <span class="quando"><b>{new Date(`${d}T12:00`).toLocaleDateString('pt-BR', { weekday: 'long' }).replace('-feira', '')}</b>{d === hoje ? 'Hoje' : d.slice(8)}</span>
  const verde = (dia: Dia, nota: string) => <>{quando}<span class="oque"><b>{dia.nome}</b><span>{regioes(dia).join(', ') || 'Fôlego'}</span><span>{quantos(dia)}{nota}</span></span></>
  const cinza = (titulo: string, nota: string) => <>{quando}<span class="oque"><b>{titulo}</b><span>{nota}</span></span><Lua /></>
  if (treino) return <div class="dia-verde">{verde({ nome: treino.nome, cor: treino.cor, itens: treino.ex.map((i) => ({ ex: i.id, s: i.s.length, lo: 0, hi: 0, r: 0, rir: 0 })) }, `, feito em ${treino.min} min`)}</div>
  if (feitas.length && x?.tipo !== 'plano') return <div class="dia-cinza">{cinza('Descanso ativo', `${feitas[0].nome}, feita`)}</div>
  if (!x) return <div class="dia-cinza">{cinza('Sem registro', e.seguros.includes(d) ? 'Uma presilha segurou este dia' : 'Este dia já passou')}</div>
  if (x.tipo === 'plano') return <a class="dia-verde" href={`#/plano/${x.i}`}>{verde(x.dia, `, ${minutosDe(x.dia.itens)} min`)}</a>
  if (x.tipo === 'agenda') return x.dia.cor === 'branca'
    ? <button class="dia-cinza" onClick={abrir}>{cinza(x.dia.nome, `${quantos(x.dia)}, marcada por você`)}</button>
    : <button class="dia-verde" onClick={abrir}>{verde(x.dia, ', marcado por você')}</button>
  return <button class="dia-cinza" onClick={abrir}>{cinza('Descanso', 'Toque para planejar algo')}</button>
}

export function Plano() {
  const e = useEstado()
  const hoje = dataDe()
  const [s, vai] = useState(0)
  const [aberto, abre] = useState('')
  const [modelos, mostra] = useState(false)
  const [aviso, avisa] = useState('')
  const receberArquivo = async (f: File) => {
    const dias = desempacotar(await f.text())
    if (!dias) return avisa('Este arquivo não tem treinos do Awesome Shape. Nada mudou.')
    mudar((x) => ({ meus: [...x.meus, ...dias] }))
    avisa(dias.length === 1 ? 'Treino guardado em Montados por você.' : `${dias.length} treinos guardados em Montados por você.`)
  }
  const ciclo = semanasDo(e.plano), fixo = temDiaFixo(e.plano)
  const fila = useMemo(() => previstos(e, hoje, Math.max(14, 7 * semanasDo(e.plano))), [e, hoje])
  const montados = <ol class="resumo">{e.meus.map((d, i) => <li key={i}><a href={`#/meus/${i}`}><i class={`cor ${d.cor}`} /><div><b>{d.nome}</b><span>{d.itens.length ? `${quantos(d)}, ${minutosDe(d.itens)} min` : 'Vazio'}</span></div></a></li>)}</ol>
  const criar = () => {
    mudar((x) => ({ meus: [...x.meus, { nome: `Meu treino ${x.meus.length + 1}`, cor: 'verde', itens: [] }] }))
    ir(`/meus/${e.meus.length}`)
  }
  return (
    <main>
      <h1>Seu plano</h1>
      {!e.plano.length && <p class="alerta">O treino de força está guardado até a liberação do seu médico. Quando tiver, avise em <a href="#/ajustes">Ajustes</a>.</p>}
      {ciclo > 2
        ? <label class="campo"><span>Semana</span><select aria-label="Semana" value={s} onChange={(x) => vai(Number(x.currentTarget.value))}>{Array.from({ length: ciclo }, (_, k) => { const n = semanaDoCiclo(e, semana(hoje, k)[0]); return <option key={k} value={k}>{k === 0 ? 'Esta semana' : k === 1 ? 'Próxima semana' : `Daqui a ${k} semanas`}{n ? ` (${n} de ${ciclo})` : ''}</option> })}</select></label>
        : <Seletor rotulo="Semana" valor={s ? '1' : '0'} muda={(i) => vai(Number(i))} opcoes={[['0', 'Esta semana'], ['1', 'Próxima semana']]} />}
      {semanaLeve(e, semana(hoje, s)[0]) && <p class="faixa-aviso">Semana leve: os treinos do plano vêm com metade das séries e 10% menos peso.</p>}
      <ol class="agenda">{semana(hoje, s).map((d) => <li key={d}><DiaDaSemana d={d} hoje={hoje} x={fila.get(d)} abrir={() => abre(d)} /></li>)}</ol>
      {e.plano.length > 0 && <p class="miudo">Toque em um treino para trocar, tirar ou acrescentar exercícios. {fixo ? `Cada treino tem dia fixo${ciclo > 1 ? `, e depois da semana ${ciclo} volta a primeira` : ''}. Se perder um, dá para repor em Começar.` : 'Se você perder um dia, o treino passa para o próximo.'}</p>}
      {!e.perfil!.restrito && <>
        <h2>Montados por você</h2>
        {e.meus.length > 8 ? <details><summary>Ver os {e.meus.length} treinos</summary>{montados}</details> : e.meus.length > 0 && montados}
        <Botao leve onClick={criar}>Montar um treino</Botao>
        <Botao leve href="#/importar">Importar treino, semana ou mês</Botao>
        <Botao leve onClick={() => mostra(true)}>Ver modelos prontos</Botao>
        <h2>Compartilhar</h2>
        {aviso && <p class="faixa-aviso" role="status">{aviso}</p>}
        <p>Guarde seu plano em um arquivo para mandar a alguém, ou abra um que você recebeu. Suas cargas não vão.</p>
        <div class="dupla"><Botao leve disabled={!e.plano.length} onClick={() => baixar('awesome-shape-plano.json', 'application/json', empacotar(e.plano))}>Salvar plano</Botao><Arquivo rotulo="Abrir arquivo" aceita="application/json,.json" nome="Arquivo de treinos" escolher={(f) => void receberArquivo(f)} /></div>
        <Folha aberta={modelos} fechar={() => mostra(false)} titulo="Modelos prontos">
          <p>Os exercícios já vêm no seu equipamento e nível. Depois, mude o que quiser.</p>
          {PRONTOS.map((m) => { const dias = modelo(m.dias, e.perfil!); return <section key={m.nome}><h3>{m.nome}</h3><p>{m.sobre}</p>
            <div class="dupla"><Botao leve aria-label={`Guardar ${m.nome}`} onClick={() => { mudar((x) => ({ meus: [...x.meus, ...dias] })); mostra(false) }}>Guardar</Botao><Botao aria-label={`Usar ${m.nome} no plano`} onClick={() => { if (confirm(`Trocar seu plano da semana por "${m.nome}"? O plano atual vai para Montados por você.`)) { usarPlano(dias); mostra(false) } }}>Usar no plano</Botao></div></section> })}
        </Folha>
      </>}
      <Folha aberta={!!aberto} fechar={() => abre('')} titulo={aberto ? longa(aberto).replace(/^./, (c) => c.toUpperCase()) : ''}><Planejar data={aberto} hoje={hoje} fechar={() => abre('')} /></Folha>
    </main>
  )
}

const CORES: [Cor, string][] = [['vermelha', 'Empurrar'], ['azul', 'Puxar'], ['amarela', 'Pernas'], ['verde', 'Corpo todo']]
export function EditarDia({ lista, i }: { lista: Lista; i: number }) {
  const e = useEstado()
  const [aberto, abre] = useState<number | null>(null)
  const [trocando, troca] = useState(false)
  const [somando, soma] = useState(false)
  const [enviando, envia] = useState(false)
  const d = e[lista][i]
  if (!d) return <main><h1>Treino não encontrado</h1><a href="#/plano">Voltar ao plano</a></main>
  const salva = (x: Partial<Dia>) => mudar((s) => ({ [lista]: s[lista].map((o, k) => (k === i ? { ...o, ...x } : o)) }))
  const item = aberto === null ? null : d.itens[aberto]
  const fechar = () => { abre(null); troca(false) }
  const mudaItem = (x: object) => salva({ itens: d.itens.map((o, k) => (k === aberto ? { ...o, ...x } : o)) })
  const mover = (para: number) => { const l = [...d.itens]; const [x] = l.splice(aberto!, 1); l.splice(para, 0, x); salva({ itens: l }); abre(para) }
  return (
    <main>
      <a class="volta" href="#/plano">← Plano</a>
      {lista === 'meus' ? <>
        <label class="campo"><span>Nome do treino</span><input value={d.nome} maxLength={40} onChange={(x) => salva({ nome: x.currentTarget.value.trim() || d.nome })} /></label>
        <div class="fichas" role="group" aria-label="Tipo de treino">{CORES.map(([c, n]) => <button key={c} aria-pressed={d.cor === c} onClick={() => salva({ cor: c })}><i class={`cor ${c}`} />{n}</button>)}</div>
      </> : <h1>{d.nome}</h1>}
      {lista === 'plano' && d.quando?.map(([n], k) => <EscolheDia key={k} rotulo={n ? `Dia, na semana ${n}` : 'Dia da semana'} valor={d.quando![k][1]} muda={(x) => mudar((s) => { const plano = trocarDia(s.plano, i, k, x!); return { plano, perfil: { ...s.perfil!, dias: [...new Set(plano.flatMap((o) => (o.quando ?? []).map(([, y]) => y)))].sort() } } })} />)}
      <p>{d.itens.length ? `${minutosDe(d.itens)} minutos` : 'Escolha os exercícios. Comece pelos que movem mais de uma articulação.'}</p>
      <ul class="linhas">{d.itens.map((o, k) => { const x = ex(o.ex); return <li key={o.ex}><button class="linha" onClick={() => abre(k)}><span>{x.n}</span><em>{o.sup && k < d.itens.length - 1 ? 'em dupla, ' : ''}{o.s} × {faixa(o.lo, o.hi, porTempo(x))}</em></button></li> })}</ul>
      <Botao leve onClick={() => soma(true)}>Acrescentar exercício</Botao>
      {d.itens.length > 0 && <Botao onClick={() => { comecar(d, lista === 'plano' ? 'treino' : 'livre', { lista, i }, AQUECE[d.cor]); ir('/treino') }}>Começar este treino</Botao>}
      {ligado && d.itens.length > 0 && <button class="link" onClick={() => envia(true)}>Enviar a um amigo</button>}
      {d.itens.some((o) => !ex(o.ex).meu) && <button class="link" onClick={() => baixar('awesome-shape-treino.json', 'application/json', empacotar([d]))}>Salvar em arquivo</button>}
      {lista === 'meus' && <button class="link" onClick={() => { if (confirm(`Apagar "${d.nome}"?`)) { ir('/plano'); mudar((s) => ({ meus: s.meus.filter((_, k) => k !== i) })) } }}>Apagar treino</button>}

      <Enviar dia={d} aberta={enviando} fechar={() => envia(false)} />
      <Folha aberta={!!item} fechar={fechar} titulo={item ? ex(item.ex).n : ''}>
        {item && (trocando
          ? <ul class="linhas">{equivalentes(item.ex, e.perfil!).filter((o) => !d.itens.some((y) => y.ex === o.id)).map((o) => <li key={o.id}><button class="linha" onClick={() => { salva({ itens: d.itens.map((y, k) => (k === aberto ? { ...prescrever(o, e.perfil!, item.r > 60), s: item.s, sup: item.sup } : y)) }); fechar() }}>{o.n}</button></li>)}</ul>
          : <div class="pilha">
            <Passo rotulo="séries" valor={item.s} muda={(s) => mudaItem({ s })} min={1} max={8} />
            <Passo rotulo={porTempo(ex(item.ex)) ? 'segundos no máximo' : 'repetições no máximo'} valor={item.hi} muda={(hi) => mudaItem({ hi, lo: Math.min(item.lo, hi) })} min={1} max={porTempo(ex(item.ex)) ? 600 : 50} passo={porTempo(ex(item.ex)) ? 5 : 1} />
            <Passo rotulo="segundos de descanso" valor={item.r} muda={(r) => mudaItem({ r })} passo={15} max={300} />
            {aberto! < d.itens.length - 1 && <label class="marca"><input type="checkbox" checked={!!item.sup} onChange={() => mudaItem({ sup: item.sup ? undefined : true })} />Em dupla com o próximo, sem descanso entre os dois</label>}
            <Botao leve onClick={() => troca(true)}>Trocar por um parecido</Botao>
            <div class="dupla"><Botao leve disabled={!aberto} onClick={() => mover(aberto! - 1)}>Subir</Botao><Botao leve disabled={aberto === d.itens.length - 1} onClick={() => mover(aberto! + 1)}>Descer</Botao></div>
            <a class="link" href={`#/ex/${item.ex}`}>Ver o exercício</a>
            <button class="link" onClick={() => { salva({ itens: d.itens.filter((_, k) => k !== aberto) }); fechar() }}>Tirar do treino</button>
          </div>)}
      </Folha>
      <Folha aberta={somando} fechar={() => soma(false)} titulo="Acrescentar exercício">
        <Busca escolher={(x) => { if (!d.itens.some((o) => o.ex === x.id)) salva({ itens: [...d.itens, prescrever(x, e.perfil!, x.m.length > 2)] }); soma(false) }} />
      </Folha>
    </main>
  )
}

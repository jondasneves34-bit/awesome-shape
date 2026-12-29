import { useMemo } from 'preact/hooks'
import { sequencia, useEstado, type Estado } from '../estado'
import { previstos } from '../lib/agenda'
import { ligado } from '../lib/amigos'
import { andamento, TEXTO } from '../lib/desafios'
import { minutosDe } from '../lib/plano'
import { barraAtual, dataDe, diaSemana, somar } from '../lib/sequencia'
import { Logo } from '../ui/Logo'
import { TrocarModo } from '../ui/Modo'
import { Botao, Barra, ir, longa, type Anilha } from '../ui/pecas'
import { iniciar, opcoesDe } from './Comecar'
import { Peso } from './Peso'

const LETRA = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']
const NOME = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']
const COR = { vermelha: 'empurrar', azul: 'puxar', amarela: 'pernas', verde: 'corpo todo', branca: 'mobilidade' }

/** Sete anilhas: os dias feitos da barra atual e os próximos, na ordem do plano. */
export function anilhasDe(e: Estado, hoje: string): Anilha[] {
  const dias = barraAtual(sequencia(e, hoje), hoje)
  const lista: Anilha[] = dias.map((d) => {
    const s = e.log.filter((x) => x.d === d)
    const cor = (s.find((x) => x.tipo !== 'mobilidade') ?? s[0]).cor
    return { cor, letra: LETRA[diaSemana(d)], feita: true, dica: `${NOME[diaSemana(d)]}, ${COR[cor]}, feito` }
  })
  const fila = previstos(e, hoje, 8)
  for (let d = dias.includes(hoje) ? somar(hoje, 1) : hoje; lista.length < 7; d = somar(d, 1)) {
    const x = fila.get(d)!
    const cor = x.tipo === 'descanso' ? 'branca' : x.dia.cor
    lista.push({ cor, letra: LETRA[diaSemana(d)], feita: false, dica: `${NOME[diaSemana(d)]}, ${COR[cor]}` })
  }
  return lista
}

/** Desafios do mês com o andamento de cada um. */
export function Desafios() {
  const e = useEstado()
  if (!e.desafios) return null
  const mes = new Date(`${e.desafios.mes}-15T12:00`).toLocaleDateString('pt-BR', { month: 'long' })
  const lista = e.desafios.lista.map((d) => ({ d, n: andamento(e, d) }))
  const feitos = lista.filter((x) => x.n >= x.d.meta).length
  return (
    <section class="quadro">
      <h2>Desafios de {mes}</h2>
      <p>{feitos === lista.length ? 'Todos concluídos. No mês que vem eles sobem um degrau com você.' : `${feitos} de ${lista.length} concluídos. As metas saíram do seu plano e do que você fez nos últimos 30 dias.`}</p>
      <ul class="desafios">{lista.map(({ d, n }) => {
        const ok = n >= d.meta
        return <li key={d.id} class={ok ? 'ok' : ''}><b>{TEXTO[d.id](d)}</b><span>{ok ? 'Feito' : `${n.toLocaleString('pt-BR')} de ${d.meta.toLocaleString('pt-BR')}`}</span><div class="progresso"><i style={{ width: `${(n / d.meta) * 100}%` }} /></div></li>
      })}</ul>
    </section>
  )
}

export function Casa({ usadas }: { usadas: number }) {
  const e = useEstado()
  const hoje = dataDe()
  const seq = sequencia(e, hoje)
  const feito = seq.includes(hoje)
  const anilhas = useMemo(() => anilhasDe(e, hoje), [e, hoje])
  const falta = anilhas.filter((a) => !a.feita).length
  const quebrou = !seq.length && e.log.length > 0
  const agora = opcoesDe(e, hoje)[0]
  const descanso = agora.tipo === 'mobilidade'

  return (
    <main class="casa">
      <header><h1><Logo /></h1><p class="data">{longa(hoje)}</p></header>
      <div class="placar">
        <h2><strong>{seq.length}</strong><span>{seq.length === 1 ? <>dia<br />seguido</> : <>dias<br />seguidos</>}</span></h2>
        <p>{quebrou ? 'Hoje a barra recomeça, e voltar rende uma presilha.' : falta ? `${falta === 1 ? 'Falta 1 dia' : `Faltam ${falta} dias`} para fechar a barra.` : 'Barra fechada. Amanhã começa outra.'}</p>
      </div>
      <Barra anilhas={anilhas} presilhas={e.presilhas} />
      {usadas > 0 && <p class="faixa-aviso" role="status">{usadas === 1 ? 'Uma presilha segurou o dia que você perdeu.' : `${usadas} presilhas seguraram os dias que você perdeu.`}</p>}
      <TrocarModo />
      {e.ativa ? (
        <section class="dia"><h2>Treino em andamento</h2><p>{e.ativa.dia.nome}. Suas séries estão salvas.</p><Botao onClick={() => ir('/treino')}>Continuar treino</Botao></section>
      ) : feito ? (
        <section class="dia">
          <h2>O dia de hoje está na barra</h2>
          <p>{e.log.filter((s) => s.d === hoje).map((s) => `${s.nome}, ${s.min} min`).join('. ')}. Descansar agora faz parte do treino.</p>
          <Botao leve onClick={() => ir('/exercicios')}>Aprender um movimento</Botao>
        </section>
      ) : (
        <section class="dia">
          <h2>{descanso ? 'Dia de recuperar' : agora.dia.nome}</h2>
          <p>{descanso ? 'Mobilidade leve, 5 minutos' : `${agora.dia.itens.length} ${agora.dia.itens.length === 1 ? 'exercício' : 'exercícios'}, ${minutosDe(agora.dia.itens)} minutos`}</p>
          <Botao onClick={() => iniciar(agora)}>{descanso ? 'Começar mobilidade' : 'Começar treino'}</Botao>
          <a class="link" href="#/comecar">Outras opções para hoje</a>
        </section>
      )}
      <Desafios />
      <Peso />
      {ligado && <section class="quadro"><h2>Amigos</h2><p>Veja a sequência de quem treina com você e troque treinos.</p><Botao leve href="#/amigos">Abrir amigos</Botao></section>}
    </main>
  )
}

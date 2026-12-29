import { useState } from 'preact/hooks'
import { comecar, useEstado, type Estado, type Origem, type Tipo } from '../estado'
import { perdidos, previstos, proximo } from '../lib/agenda'
import { AQUECE, minutosDia, mobilidade, rapida, type Dia } from '../lib/plano'
import { dataDe } from '../lib/sequencia'
import { ir } from '../ui/pecas'
import { Vidro } from '../vidro/Vidro'

export interface Opcao { rotulo: string; tipo: Tipo; dia: Dia; origem: Origem }

/** O que dá para começar agora. A primeira opção é a indicada para hoje. */
export function opcoesDe(e: Estado, hoje: string): Opcao[] {
  const x = previstos(e, hoje, 1).get(hoje)!
  const mob: Opcao = { rotulo: 'Mobilidade leve', tipo: 'mobilidade', dia: mobilidade(Number(hoje.slice(-2))), origem: null }
  const lista: Opcao[] = []
  if (x.tipo === 'agenda') lista.push(x.dia.cor === 'branca' ? { ...mob, dia: x.dia } : { rotulo: x.dia.nome, tipo: 'livre', dia: x.dia, origem: null })
  const i = x.tipo === 'plano' ? x.i : proximo(e, hoje)?.i
  if (i !== undefined) {
    const cheio: Opcao = { rotulo: x.tipo === 'plano' ? e.plano[i].nome : `Adiantar ${e.plano[i].nome.toLowerCase()}`, tipo: 'treino', dia: e.plano[i], origem: { lista: 'plano', i } }
    const curto: Opcao = { rotulo: 'Só tenho 10 minutos', tipo: 'rapido', dia: rapida(e.plano[i]), origem: { lista: 'plano', i } }
    if (x.tipo === 'descanso') lista.push(mob)
    lista.push(cheio, curto)
  }
  // Dia fixo não anda na fila: o que passou pode ser reposto.
  for (const k of new Set(perdidos(e, hoje))) if (k !== i) lista.push({ rotulo: `Repor ${e.plano[k].nome.toLowerCase()}`, tipo: 'treino', dia: e.plano[k], origem: { lista: 'plano', i: k } })
  if (!lista.some((o) => o.tipo === 'mobilidade')) lista.push(mob)
  if (!e.perfil!.restrito) e.meus.forEach((dia, i) => dia.itens.length && lista.push({ rotulo: dia.nome, tipo: 'livre', dia, origem: { lista: 'meus', i } }))
  return lista
}
export function iniciar(o: Opcao) {
  comecar(o.dia, o.tipo, o.origem, o.tipo === 'treino' || o.tipo === 'livre' ? AQUECE[o.dia.cor] : [])
  ir('/treino')
}

export function Comecar() {
  const e = useEstado()
  const [n, escolhe] = useState(0)
  const lista = opcoesDe(e, dataDe())
  const o = lista[Math.min(n, lista.length - 1)]
  const play = (nome: string, toca: () => void) => <button class="play" data-glass-host="" aria-label={nome} onClick={toca}><Vidro cor /><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.2v13.6L19 12z" /></svg></button>
  if (e.ativa) return (
    <main class="comecar"><h1>Treino em andamento</h1><p>{e.ativa.dia.nome}. O cronômetro parou quando você saiu e volta de onde estava.</p>{play('Continuar treino', () => ir('/treino'))}<b class="toque">Continuar</b></main>
  )
  return (
    <main class="comecar">
      <h1>{o.dia.nome}</h1>
      <p>{o.dia.itens.length} {o.dia.itens.length === 1 ? 'exercício' : 'exercícios'}, cerca de {minutosDia(o.dia)} minutos</p>
      {play(`Começar ${o.dia.nome}`, () => iniciar(o))}
      <b class="toque">Toque para ligar o cronômetro</b>
      <div class="opcoes" role="radiogroup" aria-label="O que fazer agora">{lista.map((x, i) => <button key={i} role="radio" aria-checked={x === o} onClick={() => escolhe(i)}><b>{x.rotulo}</b><span>{x.dia.itens.length} {x.dia.itens.length === 1 ? 'exercício' : 'exercícios'}, {minutosDia(x.dia)} min</span></button>)}</div>
    </main>
  )
}

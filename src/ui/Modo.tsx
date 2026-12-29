import { useState } from 'preact/hooks'
import { estado, refazerPlano, trocarModo, useEstado } from '../estado'
import { EQUIPAMENTOS } from '../lib/base'
import type { Modo } from '../lib/plano'
import { LUGARES, TUDO } from '../telas/Entrada'
import { Botao, Folha, Passo, Seletor } from './pecas'

const NOMES: Record<Modo, string> = { musculacao: 'academia', calistenia: 'calistenia', mista: 'academia com calistenia' }

/** Academia ou peso do corpo, sempre à mão na Casa. Cada modalidade guarda o próprio plano. */
export function TrocarModo() {
  const e = useEstado()
  const p = e.perfil!
  const [teste, testa] = useState<Modo | null>(null)
  const [flexoes, mudaF] = useState(p.flexoes)
  const [barras, mudaB] = useState(p.barras)
  const [equip, mudaE] = useState<string[] | null>(null)
  const [aviso, avisa] = useState('')
  const aplica = (modo: Modo, x = {}) => {
    const antes = p.modo, volta = !!e.guardados[modo]
    trocarModo(modo, x)
    avisa(`${volta ? `Seu plano de ${NOMES[modo]} voltou de onde parou` : `Plano de ${NOMES[modo]} montado`}. O de ${NOMES[antes]} ficou guardado.`)
  }
  const muda = (modo: Modo) => {
    if (modo === p.modo) return
    // Quem só fez musculação nunca disse quantas flexões e barras faz.
    if (p.modo === 'musculacao' && !e.guardados[modo]) testa(modo)
    else aplica(modo)
  }
  const refazer = () => {
    mudaE(null)
    if (equip!.length === p.equip.length && equip!.every((q) => p.equip.includes(q))) return
    refazerPlano(equip!)
    avisa('Plano refeito com o que você tem. O anterior está em Plano, Montados por você.')
  }
  if (p.restrito) return null
  const tem = p.equip.length === TUDO.length ? 'todos' : p.equip.length === 1 ? EQUIPAMENTOS[p.equip[0]].toLowerCase() : p.equip.length ? `${p.equip.length} tipos` : 'só o corpo'
  return (
    <section class="modo" aria-label="Como você treina">
      <Seletor<Modo> rotulo="Como você treina" valor={p.modo} muda={muda} opcoes={[['musculacao', 'Academia'], ['calistenia', 'Calistenia'], ['mista', 'As duas']]} />
      {aviso && <p class="faixa-aviso" role="status">{aviso}</p>}
      <div class="dupla"><button class="link" onClick={() => mudaE(estado().perfil!.equip)}>Equipamento: {tem}</button><a class="link" href="#/importar">Importar treino</a></div>
      <Folha aberta={!!teste} fechar={() => testa(null)} titulo="Quantas você faz seguidas?">
        <div class="pilha">
          <p>Com técnica boa e sem parar. Serve para começar no ponto certo; pode ser um palpite.</p>
          <Passo rotulo="flexões" valor={flexoes} muda={mudaF} max={100} />
          <Passo rotulo="barras fixas" valor={barras} muda={mudaB} max={50} />
          <Botao onClick={() => { aplica(teste!, { flexoes, barras }); testa(null) }}>Montar o plano</Botao>
        </div>
      </Folha>
      <Folha aberta={!!equip} fechar={() => mudaE(null)} titulo="O que você tem à mão">
        {equip && <div class="pilha">
          <div class="opcoes">{LUGARES.map(([t, d, eq]) => <button key={t} aria-pressed={eq.length === equip.length && eq.every((q) => equip.includes(q))} onClick={() => mudaE(eq)}><b>{t}</b><span>{d}</span></button>)}</div>
          <div class="fichas">{TUDO.map((q) => <button key={q} aria-pressed={equip.includes(q)} onClick={() => mudaE(equip.includes(q) ? equip.filter((x) => x !== q) : [...equip, q])}>{EQUIPAMENTOS[q]}</button>)}</div>
          <Botao onClick={refazer}>Refazer o plano</Botao>
        </div>}
      </Folha>
    </section>
  )
}

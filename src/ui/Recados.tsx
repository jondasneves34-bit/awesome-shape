import { useState } from 'preact/hooks'
import { useEstado } from '../estado'
import { ligado, temConta } from '../lib/amigos'
import { ligarAvisos, situacaoAvisos } from '../lib/empurra'
import { adiarCopia, ligarCopia, manter, reagendar, resolverOutra, useNuvem } from '../lib/nuvem'
import { motivo } from '../lib/turma'
import { Botao } from './pecas'

/** Os treinos daqui são de quem usava a outra conta. Nada vai ou vem até a pessoa decidir. */
export function OutraConta() {
  const [ocupado, ocupa] = useState(false)
  const resolve = (junta: boolean) => { ocupa(true); void resolverOutra(junta).finally(() => ocupa(false)) }
  return (
    <section class="recado">
      <h2>De quem são estes treinos?</h2>
      <p>Este aparelho tem treinos de outra conta. Enquanto você não escolher, nada é enviado.</p>
      <Botao disabled={ocupado} onClick={() => resolve(true)}>São meus: juntar nesta conta</Botao>
      <Botao leve disabled={ocupado} onClick={() => { if (confirm('Tirar deste aparelho os treinos da outra conta? O que ela ainda não tinha guardado se perde.')) resolve(false) }}>São de outra pessoa: tirar daqui</Botao>
    </section>
  )
}

const DISPENSOU = 'awesome-shape-avisos-nao'
/** No máximo um convite por vez na Casa, do mais importante para o menos. */
export function Recados() {
  const e = useEstado()
  const n = useNuvem()
  const [, repinta] = useState(0)
  const [erro, falha] = useState('')
  const [ocupado, ocupa] = useState(false)
  if (!ligado || !temConta()) return null
  const faz = async (f: () => Promise<void>) => { ocupa(true); falha(''); try { await f() } catch (x) { falha(motivo(x)) } finally { ocupa(false); repinta((k) => k + 1) } }
  const aviso = erro && <p class="faixa-aviso" role="alert">{erro}</p>
  if (n.situacao === 'outra') return <OutraConta />
  if (n.ligada === undefined) return (
    <section class="recado">
      <h2>Seu histórico agora cabe na conta</h2>
      <p>Treinos, cargas e plano ficam guardados e aparecem em qualquer celular em que você entrar. Peso do corpo, dores e saúde continuam só aqui.</p>
      {aviso}
      <Botao disabled={ocupado} onClick={() => void faz(ligarCopia)}>Guardar na conta</Botao>
      <button class="link" disabled={ocupado} onClick={adiarCopia}>Agora não</button>
    </section>
  )
  if (e.log.length && situacaoAvisos() === 'desligadas' && !localStorage.getItem(DISPENSOU)) return (
    <section class="recado">
      <h2>Posso cutucar você?</h2>
      <p>Aviso na hora do treino e quando a sequência estiver por um fio. Prometo ser breve e quase sempre engraçado.</p>
      {aviso}
      <Botao disabled={ocupado} onClick={() => void faz(async () => { await ligarAvisos(); reagendar(); await manter() })}>Ligar notificações</Botao>
      <button class="link" disabled={ocupado} onClick={() => { localStorage.setItem(DISPENSOU, '1'); repinta((k) => k + 1) }}>Agora não</button>
    </section>
  )
  return null
}

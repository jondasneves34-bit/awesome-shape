import { useState } from 'preact/hooks'
import { useEstado } from '../estado'
import { ligado, temConta } from '../lib/amigos'
import { avisosDispensados, dispensarAvisos, ligarAvisos, querAvisos, situacaoAvisos } from '../lib/empurra'
import { adiarCopia, ligarCopia, manter, reagendar, resolverOutra, useNuvem } from '../lib/nuvem'
import { motivo } from '../lib/turma'
import { Botao, ir } from './pecas'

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

/** No máximo um convite por vez na Casa, do mais importante para o menos. */
export function Recados() {
  const e = useEstado()
  const n = useNuvem()
  const [, repinta] = useState(0)
  const [erro, falha] = useState('')
  const [ocupado, ocupa] = useState(false)
  if (!ligado || !e.perfil) return null
  const faz = async (f: () => Promise<void>) => { ocupa(true); falha(''); try { await f() } catch (x) { falha(motivo(x)) } finally { ocupa(false); repinta((k) => k + 1) } }
  const aviso = erro && <p class="faixa-aviso" role="alert">{erro}</p>
  if (n.situacao === 'outra') return <OutraConta />
  if (temConta() && n.ligada === undefined) return (
    <section class="recado">
      <h2>Seu histórico agora cabe na conta</h2>
      <p>Treinos, cargas e plano ficam guardados e aparecem em qualquer celular em que você entrar. Peso do corpo, dores e saúde continuam só aqui.</p>
      {aviso}
      <Botao disabled={ocupado} onClick={() => void faz(ligarCopia)}>Guardar na conta</Botao>
      <button class="link" disabled={ocupado} onClick={adiarCopia}>Agora não</button>
    </section>
  )
  const pode = situacaoAvisos()
  if (erro && pode === 'bloqueadas') return <section class="recado">{aviso}</section>
  if (avisosDispensados()) return null
  const nao = <button class="link" disabled={ocupado} onClick={() => { dispensarAvisos(); repinta((k) => k + 1) }}>Agora não</button>
  if (pode === 'instalar') return (
    <section class="recado">
      <h2>Posso cutucar você?</h2>
      <p>No iPhone, só consigo avisar com o app na Tela de Início. No Safari, toque em <b>Compartilhar</b>, depois em <b>Adicionar à Tela de Início</b>, e deixe <b>Abrir como App da Web</b> ligado.</p>
      {temConta() ? <p>O app novo abre vazio: toque em <b>Já tenho conta</b> e seus treinos voltam.</p> : <><p>O app novo abre vazio. Para levar seu plano, crie sua conta antes.</p><Botao href="#/perfil">Criar conta</Botao></>}
      {nao}
    </section>
  )
  if (pode !== 'desligadas') return null
  if (!temConta() && querAvisos()) return (
    <section class="recado">
      <h2>Falta só a conta</h2>
      <p>Os avisos saem do servidor. Crie seu usuário e as notificações ligam sozinhas.</p>
      <Botao href="#/perfil">Criar conta ou entrar</Botao>
      {nao}
    </section>
  )
  return (
    <section class="recado">
      <h2>Posso cutucar você?</h2>
      <p>Aviso na hora do treino e quando a sequência estiver por um fio. Prometo ser breve e quase sempre engraçado.</p>
      {aviso}
      <Botao disabled={ocupado} onClick={() => void faz(async () => { if (!(await ligarAvisos())) return ir('/perfil'); reagendar(); await manter() })}>Ligar notificações</Botao>
      {nao}
    </section>
  )
}

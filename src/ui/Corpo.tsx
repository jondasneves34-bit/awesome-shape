import { useEffect, useRef, useState } from 'preact/hooks'
import type { ExercisePlayer } from '../player'
import type { Exercicio, Sexo } from '../lib/base'
import { MidiaDoMeu } from './Meu'

interface Props {
  e: Exercicio
  sexo: Sexo
  destaque?: string
  /** Erro em destaque; `certo` mostra a forma correta no mesmo ponto. */
  erro?: { id: string; region: string } | null
  certo?: boolean
  /** 0 mostra todos os músculos, 1 o primeiro, -1 nenhum. */
  musculo?: number
  velocidade?: number
  /** Posição de 0 a 1. Quando presente, a animação para nesse ponto. */
  ponto?: number
}
const DADOS = `${import.meta.env.BASE_URL}data`

/** Corpo 3D do exercício, ou GIF quando não há 3D. Sem WebGL ou sem rede, o treino continua só com texto. */
export function Corpo({ e, sexo, destaque = '#d3281f', erro = null, certo = false, musculo = 0, velocidade = 1, ponto }: Props) {
  const tela = useRef<HTMLCanvasElement>(null)
  const player = useRef<ExercisePlayer | null>(null)
  const [fase, muda] = useState<'carregando' | 'pronto' | 'falhou'>('carregando')
  const [vez, tenta] = useState(0)
  const [perto, aproxima] = useState(false)

  useEffect(() => () => { player.current?.dispose(); player.current = null }, [])
  useEffect(() => {
    if (e.gif || e.meu) { player.current?.dispose(); player.current = null; return }
    let vivo = true
    muda('carregando')
    void (async () => {
      try {
        const { ExercisePlayer } = await import('../player')
        if (!vivo || !tela.current) return
        player.current ??= new ExercisePlayer(tela.current, { data: DADOS, accent: destaque, background: null, onZoom: aproxima })
        const ok = await player.current.load(e.id, sexo, musculo === -1 ? e.m.map(() => 0) : e.m.map(([, v]) => v))
        if (vivo && ok) muda('pronto')
      } catch {
        if (vivo) muda('falhou')
      }
    })()
    return () => { vivo = false }
  }, [e.id, sexo, musculo === -1, vez])

  const p = player.current
  useEffect(() => { if (p && fase === 'pronto') p.speed = velocidade }, [p, fase, velocidade])
  useEffect(() => { if (p && fase === 'pronto' && musculo >= 0) p.select(musculo) }, [p, fase, musculo])
  useEffect(() => { if (p && fase === 'pronto') p.compare(erro, !certo) }, [p, fase, erro?.id, certo])
  useEffect(() => { p?.setColors(destaque, null) }, [p, destaque])
  useEffect(() => {
    if (!p || fase !== 'pronto') return
    if (ponto === undefined) p.play()
    else { p.pause(); p.seek(ponto * (e.q - 1)) }
  }, [p, fase, ponto])

  if (e.meu) return <div class="corpo"><MidiaDoMeu key={e.id} id={e.id} nome={e.n} /></div>
  if (e.gif) return <div class="corpo"><img src={`${import.meta.env.BASE_URL}gifs/${e.id}.gif`} alt={`Demonstração: ${e.n}`} /></div>
  return (
    <div class="corpo" data-fase={fase}>
      <canvas ref={tela} role="img" aria-label={`Demonstração em 3D: ${e.n}. Arraste para os lados para girar.`} />
      {perto && <button class="girar afastar" onClick={() => player.current?.afastar()}>Tirar zoom</button>}
      {fase === 'carregando' && <p class="aviso3d" role="status">Carregando o movimento</p>}
      {fase === 'falhou' && <p class="aviso3d">O 3D não carregou. As instruções continuam valendo. <button class="link" onClick={() => tenta(vez + 1)}>Tentar de novo</button></p>}
    </div>
  )
}

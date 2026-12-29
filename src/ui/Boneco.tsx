import { useEffect, useRef, useState } from 'preact/hooks'
import type { ExercisePlayer } from '../player'
import { MUSCULOS, type Sexo } from '../lib/base'
import { Vidro } from '../vidro/Vidro'
import { aposTroca } from './pecas'

/** Na mesma ordem do mapa gerado por scripts/mapa.mjs. */
export const NOMES = Object.keys(MUSCULOS).sort()
/** Exercício que começa em pé, com os braços soltos. */
export const POSE = 'squat-to-calf-raise'

/** Corpo parado com cada músculo pintado de 0 a 1. Com `toca`, um toque devolve o músculo. */
export function Boneco({ sexo, forca, toca, cor = '#d3281f', rotulo }: { sexo: Sexo; forca: Record<string, number>; toca?: (m: string) => void; cor?: string; rotulo: string }) {
  const tela = useRef<HTMLCanvasElement>(null)
  const player = useRef<ExercisePlayer | null>(null)
  const aoTocar = useRef(toca)
  aoTocar.current = toca
  const [fase, muda] = useState<'carregando' | 'pronto' | 'falhou'>('carregando')
  const [costas, vira] = useState(false)
  const [perto, aproxima] = useState(false)
  useEffect(() => {
    let vivo = true
    void (async () => {
      try {
        await aposTroca()
        if (!vivo) return
        const { ExercisePlayer } = await import('../player')
        if (!vivo || !tela.current) return
        const p = new ExercisePlayer(tela.current, { data: `${import.meta.env.BASE_URL}data`, accent: cor, background: null, mapa: true, onZoom: aproxima, onMuscle: (n) => n && aoTocar.current?.(NOMES[n - 1]) })
        player.current = p
        if (!(await p.load(POSE, sexo, NOMES.map(() => 0))) || !vivo) return
        p.pause()
        p.seek(0)
        muda('pronto')
      } catch { if (vivo) muda('falhou') }
    })()
    return () => { vivo = false; player.current?.dispose(); player.current = null }
  }, [sexo])
  const chave = JSON.stringify(forca)
  useEffect(() => { if (fase === 'pronto') player.current?.pintar(NOMES.map((m) => forca[m] ?? 0)) }, [fase, chave])
  return (
    <div class="boneco">
      <div class="corpo" data-fase={fase}>
        <canvas ref={tela} role="img" aria-label={rotulo} />
        {fase === 'carregando' && <p class="aviso3d" role="status">Carregando o corpo</p>}
        {fase === 'falhou' && <p class="aviso3d">O 3D não carregou. {toca ? 'Use a lista de músculos abaixo.' : 'Os números abaixo continuam valendo.'}</p>}
      </div>
      {perto && <button class="girar afastar" onClick={() => player.current?.afastar()}>Tirar zoom</button>}
      <button class="girar" data-glass-host="" disabled={fase !== 'pronto'} onClick={() => { player.current?.virar(!costas); vira(!costas) }}><Vidro />{costas ? 'Ver frente' : 'Ver costas'}</button>
    </div>
  )
}

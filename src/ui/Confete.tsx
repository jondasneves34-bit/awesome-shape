import { useEffect, useRef } from 'preact/hooks'
import { calmo } from './pecas'

const CORES = ['#d3281f', '#1c5fc4', '#f6c81c', '#17793f', '#ffffff']
/** Chuva de papel e anilhas nas cores do app. Some sozinha em cerca de cinco segundos. */
export function Confete() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current!
    const x = c.getContext('2d')
    if (calmo() || !x) return
    const [L, A] = [innerWidth, innerHeight]
    const e = Math.min(2, devicePixelRatio)
    c.width = L * e
    c.height = A * e
    x.scale(e, e)
    // Dois canhões nos cantos de baixo, apontados para o centro.
    const pecas = Array.from({ length: 150 }, (_, i) => {
      const lado = i % 2
      return { x: lado ? L : 0, y: A * 0.75, vx: (lado ? -1 : 1) * (80 + Math.random() * L * 0.95), vy: -A * (0.55 + Math.random() * 0.75), a: Math.random() * 6, va: (Math.random() - 0.5) * 12, t: 6 + Math.random() * 7, cor: CORES[i % 5], anilha: i % 4 === 0 }
    })
    let antes = 0, quadro = 0, vida = 0
    const pinta = (t: number) => {
      const dt = antes ? Math.min(0.04, (t - antes) / 1000) : 0
      antes = t
      vida += dt
      x.clearRect(0, 0, L, A)
      for (const p of pecas) {
        p.vx *= 1 - 1.1 * dt
        p.vy = Math.min(190, p.vy + A * 1.1 * dt)
        p.x += p.vx * dt
        p.y += p.vy * dt
        p.a += p.va * dt
        x.save()
        x.translate(p.x, p.y)
        x.rotate(p.a)
        x.scale(1, Math.cos(p.a * 1.7))
        if (p.anilha) { x.strokeStyle = p.cor; x.lineWidth = p.t * 0.6; x.beginPath(); x.arc(0, 0, p.t * 0.8, 0, 7); x.stroke() } else { x.fillStyle = p.cor; x.fillRect(-p.t / 2, -p.t / 3, p.t, p.t * 0.66) }
        x.restore()
      }
      if (vida < 6 && pecas.some((p) => p.y < A + 20)) quadro = requestAnimationFrame(pinta)
    }
    const espera = setTimeout(() => (quadro = requestAnimationFrame(pinta)), 350)
    return () => { clearTimeout(espera); cancelAnimationFrame(quadro) }
  }, [])
  return <canvas ref={ref} class="confete" aria-hidden="true" />
}

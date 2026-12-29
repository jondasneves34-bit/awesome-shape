import type { ComponentChildren } from 'preact'
import { useEffect, useState } from 'preact/hooks'

/**
 * Liquid glass do app, sobre https://github.com/bilalgursen/liquid-glass (pasta `kit`, ver LEIA.md).
 * O kit só é baixado depois da primeira tela. Até lá, e sem WebGL2 ou placa de vídeo, vale o visual do CSS.
 * O vidro só entra com os shaders prontos: quem chega depois de um toque faria o motor travar a tela até compilar.
 */
type Kit = Pick<typeof import('./kit/glass-layer'), 'GlassLayer'> & Pick<typeof import('./kit/glass-lens'), 'GlassLens'>
let kit: Kit | null = null
let vindo: Promise<Kit | null> | null = null
/** Página carregada e parada: compilar antes disso atrasaria a abertura. */
const calma = () => new Promise<unknown>((ok) => {
  const vai = () => setTimeout(() => ('requestIdleCallback' in window ? requestIdleCallback(ok, { timeout: 2000 }) : ok(0)), 500)
  if (document.readyState === 'complete') vai()
  else addEventListener('load', vai, { once: true })
})
/** Sem placa de vídeo o navegador faz o WebGL no processador, e o vidro travaria a tela. */
function temPlaca(): boolean {
  const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true })
  if (!gl) return false
  const nome = String(gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER))
  gl.getExtension('WEBGL_lose_context')?.loseContext()
  return !/swiftshader|llvmpipe|softpipe|basic render/i.test(nome)
}
const baixar = (): Promise<Kit | null> => (vindo ??= calma().then(() => temPlaca() ? Promise.all([import('./kit/glass-layer'), import('./kit/glass-lens'), import('./kit/engine')]) : null).then(async (partes) => {
  if (!partes) return null
  const [a, b, { getGlassEngine }] = partes
  const motor = getGlassEngine()
  if (!motor) return null
  // Tudo o que o app usa: a barra e os botões sobre o 3D (com "face"), os botões na cor do app e as lentes.
  motor.prepare(['face', 'lit', 'pass'])
  motor.prepare(['lit', 'pass'])
  do await new Promise((ok) => setTimeout(ok, 100)); while (!motor.compiled())
  const regras = document.createElement('style')
  regras.textContent = a.GLASS_CSS
  document.head.append(regras)
  return (kit = { GlassLayer: a.GlassLayer, GlassLens: b.GlassLens })
}).catch(() => (vindo = null)))

function useKit(): Kit | null {
  const [k, chegou] = useState(kit)
  useEffect(() => {
    if (k) return
    let vivo = true
    void baixar().then((n) => { if (vivo && n) chegou(n) })
    return () => { vivo = false }
  }, [])
  return k
}
const opaco = () => matchMedia('(prefers-reduced-transparency: reduce), (prefers-contrast: more)').matches

// Fora do componente: um objeto novo a cada desenho faria o vidro se redesenhar.
const FOLGA = { x: 0, y: 0, fixedWidth: true }
const SEM_LUZ = { pointerLight: false }

/**
 * Primeiro filho de um elemento com `data-glass-host`. Com `cor`, o vidro usa o fundo do próprio elemento,
 * para botões sobre a tela lisa. Sem `cor`, é transparente e mostra o que passa por trás. `barra` fica parada ao toque.
 */
export function Vidro({ cor, barra }: { cor?: boolean; barra?: boolean }) {
  const k = useKit()
  if (!k || (!cor && opaco())) return null
  if (cor) return <k.GlassLayer material="tinted" pull={false} />
  return barra ? <k.GlassLayer surface="hybrid" floating swell={false} flash={0.25} slack={FOLGA} optics={SEM_LUZ} /> : <k.GlassLayer surface="hybrid" pull={false} />
}

/** Lente que corre até a opção escolhida. Fica no elemento que contém os `Alvo`. `barra` é a lente sobre outro vidro. */
export function Lente({ valor, barra }: { valor: string; barra?: boolean }) {
  const k = useKit()
  if (!k || (barra && opaco())) return null
  return <k.GlassLens value={valor} orientation="horizontal" surface={barra ? 'hybrid' : 'liquid'} />
}

/** Miolo de cada opção. O papel `tab` é só como a lente encontra as opções: fica escondido dos leitores de tela, e quem o contém (link ou botão) leva o nome. */
export const Alvo = ({ marcado, children }: { marcado: boolean; children: ComponentChildren }) => (
  <span class="miolo" role="tab" aria-hidden="true">{marcado && <span class="marcado" data-glass-highlight="" />}{children}</span>
)

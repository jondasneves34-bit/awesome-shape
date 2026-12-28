import { Asset, type ClipHeader, type RigHeader } from './asset'

/** Mão aberta acima da cabeça: a malha de fábrica abre o tronco como uma asa.  */
export const BRACO_ALTO = new Set(['jumping-jack', 'bodyweight-squat-to-stand', 'vertical-jump', 'snap-down-landing'])

/**
 * Corpo para movimentos de mão aberta com o braço acima da cabeça.
 * A malha "palm" foi pesada para o braço baixo e o tronco abre como uma asa quando ele sobe;
 * a "overhead" acompanha o braço, mas tem a mão fechada. As duas têm os mesmos vértices:
 * aqui o corpo vem da "overhead" e a mão e o punho, da "palm".
 */
export function maoAberta(palma: Asset<RigHeader>, alto: Asset<RigHeader>): Asset<RigHeader> {
  const juntas = palma.header.joints
  const mao = juntas.map((j) => /^(grip|fore2)/.test(j))
  const [a, b] = [palma, alto].map((r) => ({ spans: r.array('spans', Uint8Array), bones: r.array('bones', Uint8Array), bind: r.floats('bind') }))
  const spans = new Uint8Array(a.spans.length)
  const bones: number[] = []
  const bind: number[] = []
  for (let i = 0, ca = 0, cb = 0; i < spans.length; ca += a.spans[i], cb += b.spans[i], i++) {
    const daMao = a.bones.subarray(ca, ca + a.spans[i]).some((o) => mao[o])
    const [r, c] = daMao ? [a, ca] : [b, cb]
    spans[i] = r.spans[i]
    bones.push(...r.bones.subarray(c, c + spans[i]))
    bind.push(...r.bind.subarray(4 * c, 4 * (c + spans[i])))
  }
  const trocadas: Record<string, Uint8Array | Float32Array> = { spans, bones: Uint8Array.from(bones), bind: Float32Array.from(bind) }
  return new (class extends Asset<RigHeader> {
    override array(key: string, Type: never) { return (trocadas[key] ?? palma.array(key, Type)) as never }
  })(palma.header, new ArrayBuffer(0))
}

/** O mesmo clipe com as faces agrupadas por músculo do corpo inteiro. `mapa` tem um músculo por face, 0 é nenhum. */
export function corpoInteiro(clip: Asset<ClipHeader>, mapa: Uint8Array): Asset<ClipHeader> {
  const grupos: number[][] = Array.from({ length: Math.max(...mapa) + 1 }, () => [])
  mapa.forEach((m, face) => grupos[m].push(face))
  const faces = Uint16Array.from(grupos.slice(1).flat())
  const header: ClipHeader = { ...clip.header, counts: grupos.map((g) => 3 * g.length), camera: { center: [0, 0.9, 0], from: [0, 0.08, 1], height: 1.98, width: 1.25 } }
  return new (class extends Asset<ClipHeader> {
    override has(key: string) { return clip.has(key) }
    override array(key: string, Type: never) { return (key === 'faces' ? faces : clip.array(key, Type)) as never }
  })(header, new ArrayBuffer(0))
}

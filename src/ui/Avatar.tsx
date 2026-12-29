import { useEstado } from '../estado'

export const VISUAIS = 12
/** Fundo de cada visual: as cores das anilhas, a mesma ordem para os dois corpos. */
const FUNDO = ['vermelha', 'azul', 'amarela', 'verde', 'carvao', 'aco']
export interface Rosto { visual?: number | null; foto?: string | null }

/** Rosto da pessoa: a foto dela ou um dos visuais prontos. Só enfeite; o nome vem sempre ao lado. */
export function Avatar({ de, lado = 44 }: { de: Rosto; lado?: number }) {
  const v = Math.min(VISUAIS - 1, Math.max(0, Math.trunc(Number(de.visual)) || 0))
  return <span class={`avatar ${FUNDO[v % 6]}`} style={{ width: `${lado}px`, height: `${lado}px` }}><img src={de.foto || `${import.meta.env.BASE_URL}perfis/${v}.webp`} alt="" width={lado} height={lado} /></span>
}
/** Sem escolha, o visual acompanha o corpo 3D da pessoa. */
export function useVisual(): number {
  const e = useEstado()
  return e.eu.visual ?? (e.perfil?.sexo === 'female' ? 6 : 0)
}

import type { Sexo } from '../lib/base'
import { SILHUETA } from './silhueta'

/** Braços e pernas abertos, como o homem vitruviano, com o corpo do personagem 3D escolhido. */
export const Vitruviano = ({ sexo }: { sexo: Sexo }) => (
  <svg class="vitruviano" viewBox="0 0 32 32" fill="currentColor" stroke="none">
    <path d={SILHUETA[sexo]} />
  </svg>
)

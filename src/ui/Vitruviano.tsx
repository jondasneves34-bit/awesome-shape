import type { Sexo } from '../lib/base'
import { SILHUETA } from './silhueta'

/** Homem ou mulher de Vitrúvio, com o corpo do personagem 3D escolhido. */
export const Vitruviano = ({ sexo }: { sexo: Sexo }) => (
  <svg class="vitruviano" viewBox="0 0 32 32" fill="none" stroke="currentColor">
    <g opacity="0.65" stroke-width="1"><circle cx="16" cy="16" r="14.9" /><path d="M3.7 6.3h24.6v24.6H3.7z" stroke-linejoin="round" /></g>
    <path d={SILHUETA[sexo]} fill="currentColor" stroke="none" />
  </svg>
)

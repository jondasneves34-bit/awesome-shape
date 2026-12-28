/** Chama que cresce com os dias seguidos, até o sétimo. Apagada, fica cinza e parada. */
export const Fogo = ({ dias, aceso, tamanho = 40 }: { dias: number; aceso: boolean; tamanho?: number }) => (
  <svg class={`fogo ${aceso ? 'aceso' : 'apagado'}`} viewBox="0 0 64 80" width={tamanho * 0.8} height={tamanho} aria-hidden="true" style={{ '--n': 0.44 + 0.08 * Math.min(7, Math.max(1, dias)), '--v': `${1.5 - 0.1 * Math.min(7, dias)}s` }}>
    <g class="chama">
      <path class="fora" d="M32 2C36 16 54 27 54 50A22 27 0 0 1 10 50C10 37 18 32 20 19C26 23 28 28 28 33C34 25 34 12 32 2Z" />
      <path class="meio" d="M33 28C36 38 46 42 46 57A14 19 0 0 1 18 57C18 48 24 45 25 37C29 40 31 43 31 46C35 41 34 34 33 28Z" />
      <path class="dentro" d="M32 50C35 56 40 59 40 66A8 11 0 0 1 24 66C24 60 30 58 32 50Z" />
    </g>
  </svg>
)

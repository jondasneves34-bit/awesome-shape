/** Cada degrau tem uma forma própria, da anilha simples à coroa de louros. */
const FORMA: Record<number, { corpo: string; cor: string; borda: string; texto: string }> = {
  25: { corpo: 'M60 14A46 46 0 1 1 59.9 14Z', cor: 'oklch(0.36 0.02 257)', borda: 'var(--vermelha)', texto: '#fff' },
  50: { corpo: 'M60 10L103 35V85L60 110L17 85V35Z', cor: 'var(--vermelha)', borda: 'oklch(0.72 0.18 55)', texto: '#fff' },
  100: { corpo: 'M60 8L106 22V62C106 88 84 104 60 114C36 104 14 88 14 62V22Z', cor: 'var(--azul)', borda: 'oklch(0.8 0.03 257)', texto: '#fff' },
  365: { corpo: Array.from({ length: 24 }, (_, i) => { const r = i % 2 ? 43 : 53; const a = (i * Math.PI) / 12; return `${i ? 'L' : 'M'}${(60 + r * Math.sin(a)).toFixed(1)} ${(60 - r * Math.cos(a)).toFixed(1)}` }).join('') + 'Z', cor: 'var(--amarela)', borda: 'oklch(0.62 0.13 80)', texto: 'var(--tinta)' },
}
export function Emblema({ dias, tem }: { dias: number; tem: boolean }) {
  const f = FORMA[dias]
  return (
    <svg class="emblema" viewBox="0 0 120 120" aria-hidden="true">
      <path d={f.corpo} style={{ fill: tem ? f.cor : 'var(--linha)', stroke: tem ? f.borda : 'var(--contorno)' }} stroke-width="6" stroke-linejoin="round" stroke-dasharray={tem ? undefined : '7 6'} />
      {tem && <path transform="translate(47 21) scale(0.4)" fill={dias === 365 ? 'var(--vermelha)' : 'var(--amarela)'} d="M32 2C36 16 54 27 54 50A22 27 0 0 1 10 50C10 37 18 32 20 19C26 23 28 28 28 33C34 25 34 12 32 2Z" />}
      <text x="60" y={tem ? 82 : 72} text-anchor="middle" style={{ fill: tem ? f.texto : 'var(--texto)' }}>{dias}</text>
      {tem && dias === 365 && <path d="M30 88Q60 104 90 88" fill="none" stroke="var(--tinta)" stroke-width="3" stroke-linecap="round" />}
    </svg>
  )
}

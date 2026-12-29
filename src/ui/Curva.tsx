import { useState } from 'preact/hooks'
import { diasEntre } from '../lib/numeros'
import { curta } from './pecas'

const L = 340, A = 176, ESQ = 38, DIR = 12, CIMA = 14, BAIXO = 26

/** Linha de um exercício ao longo do tempo, no mesmo desenho do gráfico de peso. */
export function Curva({ pontos, texto, rotulo }: { pontos: { d: string; v: number }[]; texto: (v: number) => string; rotulo: string }) {
  const [foco, foca] = useState<number | null>(null)
  const fim = pontos.length - 1
  const d0 = pontos[0].d
  const dias = Math.max(1, diasEntre(d0, pontos[fim].d))
  const vs = pontos.map((p) => p.v)
  const passo = [1, 2, 5, 10, 20, 50, 100, 200, 500].find((p) => (Math.max(...vs) - Math.min(...vs)) / p <= 3) ?? 1000
  const y0 = Math.max(0, Math.floor((Math.min(...vs) - 0.4) / passo) * passo)
  const y1 = Math.ceil((Math.max(...vs) + 0.4) / passo) * passo
  const x = (d: string) => ESQ + (diasEntre(d0, d) / dias) * (L - ESQ - DIR)
  const y = (v: number) => CIMA + ((y1 - v) / (y1 - y0)) * (A - CIMA - BAIXO)
  const aponta = (ev: PointerEvent) => {
    const r = (ev.currentTarget as Element).getBoundingClientRect()
    const px = ((ev.clientX - r.left) / r.width) * L
    foca(pontos.reduce((m, p, i) => (Math.abs(x(p.d) - px) < Math.abs(x(pontos[m].d) - px) ? i : m), 0))
  }
  const visto = pontos[foco ?? fim]
  return (
    <figure class="grafico">
      <svg viewBox={`0 0 ${L} ${A}`} role="img" aria-label={`${rotulo}: de ${texto(vs[0])} em ${curta(d0)} a ${texto(vs[fim])} em ${curta(pontos[fim].d)}.`} onPointerMove={aponta} onPointerDown={aponta} onPointerLeave={() => foca(null)}>
        {Array.from({ length: Math.round((y1 - y0) / passo) + 1 }, (_, i) => y0 + i * passo).map((v) => <g key={v}><line class="grade" x1={ESQ} x2={L - DIR} y1={y(v)} y2={y(v)} /><text x={ESQ - 7} y={y(v) + 4} text-anchor="end">{v}</text></g>)}
        {foco !== null && <line class="mira" x1={x(visto.d)} x2={x(visto.d)} y1={CIMA} y2={A - BAIXO} />}
        <polyline class="real" points={pontos.map((p) => `${x(p.d)},${y(p.v)}`).join(' ')} />
        {pontos.map((p, i) => (pontos.length < 20 || i === fim || i === foco) && <circle key={p.d} class="ponto" cx={x(p.d)} cy={y(p.v)} r={i === (foco ?? fim) ? 6 : 4.5} />)}
        <text x={ESQ} y={A - 6}>{curta(d0)}</text>
        <text x={L - DIR} y={A - 6} text-anchor="end">{curta(pontos[fim].d)}</text>
      </svg>
      <figcaption aria-live="polite"><b>{texto(visto.v)}</b> em {curta(visto.d, true)}</figcaption>
    </figure>
  )
}

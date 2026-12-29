import type { ComponentChildren, JSX } from 'preact'
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import gsap from 'gsap'
import type { Cor } from '../lib/plano'
import { Alvo, Lente, Vidro } from '../vidro/Vidro'

export const calmo = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** Espera a troca de tela terminar. Montar o 3D ocupa o processador e travaria a animação no meio. */
export const aposTroca = () => new Promise<void>((ok) => { setTimeout(() => ('requestIdleCallback' in window ? requestIdleCallback(() => ok(), { timeout: 400 }) : ok()), calmo() ? 0 : 650) })

/** Endereço da tela atual, sem o #. */
export function useRota(): string {
  const le = () => location.hash.slice(1) || '/'
  const [r, muda] = useState(le)
  // Antes de pintar: com useEffect, uma troca de endereço logo na abertura se perdia.
  useLayoutEffect(() => {
    const o = () => { muda(le()); scrollTo(0, 0) }
    addEventListener('hashchange', o)
    return () => removeEventListener('hashchange', o)
  }, [])
  return r
}
export const ir = (r: string) => { location.hash = r }

type NoBotao = Omit<JSX.IntrinsicElements['button'], 'class' | 'ref'> & { leve?: boolean; href?: string }
/** Botão de vidro na cor do app. `leve` é o secundário, liso, para o vidro marcar só a ação principal. Com `href`, é um link. */
export function Botao({ leve, href, children, ...resto }: NoBotao) {
  const c = leve ? 'secundario' : 'principal'
  const vidro = leve ? undefined : ''
  if (href) return <a class={c} href={href} data-glass-host={vidro}>{!leve && <Vidro cor />}{children}</a>
  return <button class={c} data-glass-host={vidro} {...resto}>{!leve && <Vidro cor />}{children}</button>
}

/** Controle segmentado: uma escolha entre poucas opções. */
export function Seletor<T extends string>({ rotulo, opcoes, valor, muda }: { rotulo: string; opcoes: readonly (readonly [T, string])[]; valor: T; muda: (v: T) => void }) {
  return (
    <div class="seletor" role="group" aria-label={rotulo} data-glass-host="">
      <Lente valor={valor} />
      {opcoes.map(([v, n]) => <button key={v} class={v} aria-label={n} aria-pressed={v === valor} onClick={() => muda(v)}><Alvo marcado={v === valor}><span>{n}</span></Alvo></button>)}
    </div>
  )
}

export function Folha({ aberta, fechar, titulo, children }: { aberta: boolean; fechar: () => void; titulo: string; children: ComponentChildren }) {
  const ref = useRef<HTMLDialogElement>(null)
  // O aviso de "fechou" chega atrasado. Quando foi o app que fechou, ele não pode derrubar um painel recém-aberto.
  const pelaTela = useRef(false)
  useEffect(() => {
    const d = ref.current!
    if (aberta && !d.open) {
      d.showModal()
      if (!calmo()) gsap.fromTo(d, { y: 60, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.32, ease: 'expo.out', clearProps: 'all' })
    } else if (!aberta && d.open) { pelaTela.current = true; d.close() }
  }, [aberta])
  return (
    <dialog ref={ref} class="folha" aria-label={titulo} onClose={() => { if (pelaTela.current) pelaTela.current = false; else fechar() }} onClick={(e) => e.target === ref.current && fechar()}>
      <header><h2>{titulo}</h2><button class="fechar" onClick={fechar} aria-label="Fechar">✕</button></header>
      {aberta && children}
    </dialog>
  )
}

export function Passo({ rotulo, valor, muda, passo = 1, min = 0, max = 999, unidade }: { rotulo: string; valor: number; muda: (n: number) => void; passo?: number; min?: number; max?: number; unidade?: string }) {
  const cerca = (n: number) => Math.min(max, Math.max(min, Math.round(n * 100) / 100))
  // Grava enquanto digita: no Safari do iPhone, tocar em um botão não tira o foco do campo.
  const [texto, escreve] = useState<string | null>(null)
  const digita = (c: HTMLInputElement) => { escreve(c.value); if (!c.validity.badInput) muda(cerca(c.valueAsNumber || 0)) }
  return (
    <div class="passo">
      <button aria-label={`Menos ${rotulo}`} onClick={() => muda(cerca(valor - passo))}>−</button>
      <label>
        <input type="number" class={String(texto ?? valor).length > 3 ? 'longo' : undefined} inputMode="decimal" min={min} max={max} step="any" aria-label={rotulo} value={texto ?? valor} onFocus={(e) => e.currentTarget.select()} onInput={(e) => digita(e.currentTarget)} onBlur={() => escreve(null)} />
        <span>{unidade ?? rotulo}</span>
      </label>
      <button aria-label={`Mais ${rotulo}`} onClick={() => muda(cerca(valor + passo))}>+</button>
    </div>
  )
}

const SEMANA = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo']
/** Em que dia da semana o treino acontece. `fila` acrescenta a opção de não ter dia fixo. */
export function EscolheDia({ rotulo, valor, muda, fila }: { rotulo: string; valor: number | null; muda: (d: number | null) => void; fila?: boolean }) {
  return <label class="escolhe-dia"><span>{rotulo}</span><select aria-label={rotulo} value={valor === null ? '' : String(valor)} onChange={(x) => muda(x.currentTarget.value === '' ? null : Number(x.currentTarget.value))}>{fila && <option value="">Sem dia fixo</option>}{SEMANA.map((n, i) => <option key={n} value={(i + 1) % 7}>{n}</option>)}</select></label>
}

export interface Anilha { cor: Cor; letra: string; feita: boolean; dica: string }
const ALTURA: Record<Cor, number> = { vermelha: 100, azul: 93, amarela: 85, verde: 70, branca: 40 }
/** A barra da semana. `nova` anima a entrada da última anilha feita. */
export function Barra({ anilhas, presilhas, nova }: { anilhas: Anilha[]; presilhas: number; nova?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!nova || calmo()) return
    const feitas = ref.current!.querySelectorAll('.anilha.feita')
    const alvo = feitas[feitas.length - 1]
    if (!alvo) return
    // A anilha desliza, bate nas outras e a barra inteira sente o peso.
    const t = gsap.timeline({ delay: 0.25 })
    t.from(alvo, { x: 340, duration: 0.55, ease: 'power3.in' })
      .to(feitas, { x: -5, duration: 0.06, ease: 'power2.out' })
      .to(feitas, { x: 0, duration: 0.45, ease: 'expo.out' })
      .fromTo(ref.current, { y: 0 }, { y: 7, duration: 0.09, ease: 'power2.out' }, '<-0.06')
      .to(ref.current, { y: 0, duration: 0.5, ease: 'expo.out' })
    return () => { t.revert() }
  }, [nova])
  return (
    <div class="barra" ref={ref} role="img" aria-label={`Barra da semana: ${anilhas.filter((a) => a.feita).length} de 7 anilhas. ${anilhas.map((a) => a.dica).join('. ')}`}>
      {anilhas.map((a, i) => <div key={i} class={`anilha ${a.cor} ${a.feita ? 'feita' : ''}`} style={{ height: `${ALTURA[a.cor]}%` }}><b>{a.letra}</b></div>)}
      {Array.from({ length: presilhas }, (_, i) => <div key={i} class="presilha" />)}
    </div>
  )
}

export const kg = (n: number) => `${String(n).replace('.', ',')} kg`
export const relogio = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
/** Data para ler: "sexta-feira 1 de janeiro", "1 de jan." e "1 de janeiro". */
export const longa = (d: string) => new Date(`${d}T12:00`).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '')
export const curta = (d: string, inteira = false) => new Date(`${d}T12:00`).toLocaleDateString('pt-BR', { day: 'numeric', month: inteira ? 'long' : 'short' })
export const faixa = (lo: number, hi: number, tempo: boolean): string => {
  if (tempo && hi >= 120) return `${faixa(Math.round(lo / 60), Math.round(hi / 60), false)} min`
  return (lo === hi ? `${hi}` : `${lo} a ${hi}`) + (tempo ? ' s' : '')
}

let som: AudioContext | null = null
/** Só toca depois de um toque na tela, como os navegadores exigem. */
export const ligarSom = () => { try { som ??= new AudioContext(); som.resume().catch(() => {}) } catch { /* sem áudio, o treino segue em silêncio */ } }
export function apito() {
  navigator.vibrate?.([120, 60, 120])
  if (som?.state !== 'running') return
  const o = som.createOscillator()
  const v = som.createGain()
  o.frequency.value = 740
  v.gain.setValueAtTime(0.18, som.currentTime)
  v.gain.exponentialRampToValueAtTime(0.001, som.currentTime + 0.35)
  o.connect(v).connect(som.destination)
  o.start()
  o.stop(som.currentTime + 0.36)
}
/** Relógio que não atrasa com a tela apagada, porque compara com a hora final. */
export function useFalta(ate: number, fim: () => void): number {
  // Calculado na hora de desenhar: guardar em estado atrasava a troca de tela em um quadro.
  const conta = () => (ate ? Math.max(0, Math.ceil((ate - Date.now()) / 1000)) : 0)
  const [, tique] = useState(0)
  const chama = useRef(fim)
  chama.current = fim
  useEffect(() => {
    if (!ate) return
    const t = setInterval(() => {
      tique((n) => n + 1)
      if (!conta()) { clearInterval(t); chama.current() }
    }, 250)
    return () => clearInterval(t)
  }, [ate])
  return conta()
}

import { useState } from 'preact/hooks'
import { mudar, useEstado } from '../estado'
import { andado, anotar, chegada, chegou, diasEntre, ritmo, type Meta, type Peso as Registro } from '../lib/peso'
import { treinou } from '../lib/agenda'
import { dataDe } from '../lib/sequencia'
import { Confete } from '../ui/Confete'
import { curta, Folha, kg, Passo } from '../ui/pecas'

const L = 340, A = 196, ESQ = 34, DIR = 12, CIMA = 22, BAIXO = 26

/** Caminho do peso: o que foi registrado, a meta e o ritmo sugerido até ela. */
function Grafico({ pesos, meta }: { pesos: Registro[]; meta: Meta }) {
  const [foco, foca] = useState<number | null>(null)
  const ultimo = pesos[pesos.length - 1]
  const alvo = meta.feita ? null : chegada(ultimo, meta.kg)
  const d0 = pesos[0].d
  const dias = Math.max(14, diasEntre(d0, alvo ?? ultimo.d))
  const todos = [...pesos.map((p) => p.kg), meta.kg]
  const passoY = [1, 2, 5, 10, 20, 50].find((p) => (Math.max(...todos) - Math.min(...todos)) / p <= 4) ?? 50
  const y0 = Math.floor((Math.min(...todos) - 0.4) / passoY) * passoY
  const y1 = Math.ceil((Math.max(...todos) + 0.4) / passoY) * passoY
  const x = (d: string) => ESQ + (diasEntre(d0, d) / dias) * (L - ESQ - DIR)
  const y = (k: number) => CIMA + ((y1 - k) / (y1 - y0)) * (A - CIMA - BAIXO)
  const linhas = Array.from({ length: Math.round((y1 - y0) / passoY) + 1 }, (_, i) => y0 + i * passoY)
  const perto = (px: number) => pesos.reduce((m, p, i) => (Math.abs(x(p.d) - px) < Math.abs(x(pesos[m].d) - px) ? i : m), 0)
  const aponta = (ev: PointerEvent) => { const r = (ev.currentTarget as Element).getBoundingClientRect(); foca(perto(((ev.clientX - r.left) / r.width) * L)) }
  const visto = pesos[foco ?? pesos.length - 1]
  const perde = meta.kg < meta.de
  return (
    <figure class="grafico">
      <svg viewBox={`0 0 ${L} ${A}`} role="img" aria-label={`Peso de ${kg(pesos[0].kg)} em ${curta(d0)} a ${kg(ultimo.kg)} em ${curta(ultimo.d)}. Meta de ${kg(meta.kg)}${alvo ? `, por volta de ${curta(alvo)}` : ''}.`} onPointerMove={aponta} onPointerDown={aponta} onPointerLeave={() => foca(null)}>
        {linhas.map((k) => <g key={k}><line class="grade" x1={ESQ} x2={L - DIR} y1={y(k)} y2={y(k)} /><text x={ESQ - 7} y={y(k) + 4} text-anchor="end">{k}</text></g>)}
        <line class="alvo" x1={ESQ} x2={L - DIR} y1={y(meta.kg)} y2={y(meta.kg)} />
        <text class="forte" x={ESQ + 4} y={y(meta.kg) + (perde ? 15 : -7)}>Meta {kg(meta.kg)}</text>
        {alvo && <><line class="sugerido" x1={x(ultimo.d)} y1={y(ultimo.kg)} x2={x(alvo)} y2={y(meta.kg)} /><circle class="chegada" cx={x(alvo)} cy={y(meta.kg)} r="5" /></>}
        {foco !== null && <line class="mira" x1={x(visto.d)} x2={x(visto.d)} y1={CIMA} y2={A - BAIXO} />}
        <polyline class="real" points={pesos.map((p) => `${x(p.d)},${y(p.kg)}`).join(' ')} />
        {pesos.map((p, i) => (pesos.length < 20 || i === pesos.length - 1 || i === foco) && <circle key={p.d} class="ponto" cx={x(p.d)} cy={y(p.kg)} r={i === (foco ?? pesos.length - 1) ? 6 : 4.5} />)}
        <text x={ESQ} y={A - 6}>{curta(d0)}</text>
        {(alvo || pesos.length > 1) && <text x={L - DIR} y={A - 6} text-anchor="end">{curta(alvo ?? ultimo.d)}</text>}
      </svg>
      <figcaption aria-live="polite"><b>{kg(visto.kg)}</b> em {curta(visto.d)}<span class="legenda"><i class="real" />Seu peso</span>{alvo && <span class="legenda"><i class="sugerido" />Ritmo sugerido</span>}</figcaption>
    </figure>
  )
}

function Formulario({ fechar, chegar }: { fechar: () => void; chegar: () => void }) {
  const e = useEstado()
  const hoje = dataDe()
  const atual = e.pesos[e.pesos.length - 1]?.kg ?? 70
  const aberta = e.meta && !e.meta.feita ? e.meta : null
  const [peso, mudaPeso] = useState(atual)
  const [meta, mudaMeta] = useState(aberta?.kg ?? atual)
  const nova = !aberta || meta !== aberta.kg
  const valido = peso >= 30 && meta >= 30 && (!nova || meta !== peso)
  const salvar = () => {
    const m: Meta = nova ? { kg: meta, de: peso, d: hoje } : aberta
    const feita = !nova && chegou(m, peso)
    mudar((s) => ({ pesos: anotar(s.pesos, { d: hoje, kg: peso }), meta: feita ? { ...m, feita: hoje } : m }))
    fechar()
    if (feita) chegar()
  }
  return (
    <div class="pilha">
      <Passo rotulo="peso de hoje" unidade="kg hoje" valor={peso} muda={mudaPeso} passo={0.1} max={350} />
      <Passo rotulo="meta de peso" unidade="kg de meta" valor={meta} muda={mudaMeta} passo={0.5} max={350} />
      {nova && meta === peso && <p class="miudo">Escolha uma meta diferente do peso de hoje.</p>}
      {nova && valido && Math.abs(meta - peso) / peso > 0.15 && <p class="alerta">É uma mudança grande. Vá por etapas, com metas menores, e converse com um médico ou nutricionista.</p>}
      <button class="principal" disabled={!valido} onClick={salvar}>Salvar</button>
    </div>
  )
}

export function Peso() {
  const e = useEstado()
  const [aberto, abre] = useState(false)
  const [festa, celebra] = useState(false)
  const { pesos, meta } = e
  const ultimo = pesos[pesos.length - 1]
  const falta = ultimo && meta ? Math.round(Math.abs(ultimo.kg - meta.kg) * 10) / 10 : 0
  const treinos = meta ? new Set(e.log.filter((s) => s.d >= meta.d && treinou(e, s.d)).map((s) => s.d)).size : 0
  const semanas = meta?.feita ? Math.max(1, Math.round(diasEntre(meta.d, meta.feita) / 7)) : 0
  return (
    <section class="quadro peso">
      <h2>Peso e meta</h2>
      {ultimo && meta ? <>
        <p class="destaque">{meta.feita ? <>Meta de <b>{kg(meta.kg)}</b> alcançada em {curta(meta.feita)}.</> : <><b>{falta === 0 ? 'Quase lá' : `Faltam ${kg(falta)}`}</b> para a meta. Você já andou {Math.round(andado(meta, ultimo.kg) * 100)}% do caminho.</>}</p>
        <Grafico pesos={pesos} meta={meta} />
        {!meta.feita && <p>No ritmo que preserva músculo, cerca de {kg(ritmo(ultimo.kg, meta.kg))} por semana, você chega por volta de {curta(chegada(ultimo, meta.kg), true)}. O peso oscila de um dia para o outro: olhe a linha, não o ponto.</p>}
        <button class="secundario" onClick={() => abre(true)}>{meta.feita ? 'Definir nova meta' : ultimo.d === dataDe() ? 'Corrigir peso ou meta' : 'Registrar peso de hoje'}</button>
        {pesos.length > 1 && <details><summary>Todos os registros</summary><ul class="linhas">{[...pesos].reverse().map((p) => <li key={p.d}>{curta(p.d, true)}<span>{kg(p.kg)} <button class="link" aria-label={`Apagar o registro de ${curta(p.d)}`} onClick={() => mudar((s) => ({ pesos: s.pesos.filter((o) => o.d !== p.d) }))}>Apagar</button></span></li>)}</ul></details>}
      </> : <>
        <p>Diga seu peso de hoje e aonde quer chegar. O app desenha o caminho e comemora com você na chegada.</p>
        <button class="secundario" onClick={() => abre(true)}>Adicionar peso e meta</button>
      </>}
      <Folha aberta={aberto} fechar={() => abre(false)} titulo="Peso e meta"><Formulario fechar={() => abre(false)} chegar={() => celebra(true)} /></Folha>
      <Folha aberta={festa} fechar={() => celebra(false)} titulo="Você chegou lá!">
        {meta && ultimo && <div class="festa">
          <Confete />
          <p class="numero">{kg(ultimo.kg)}</p>
          <p class="grande">Parabéns! Você saiu de {kg(meta.de)} e alcançou a meta em {semanas === 1 ? 'uma semana' : `${semanas} semanas`}{treinos ? `, com ${treinos} ${treinos === 1 ? 'dia' : 'dias'} de treino no caminho` : ''}.</p>
          <p>Isso não foi sorte. Foi você aparecendo de novo, inclusive nos dias sem vontade. Guarde este momento: quem fez isso uma vez sabe fazer de novo.</p>
          <button class="principal" onClick={() => celebra(false)}>Continuar</button>
        </div>}
      </Folha>
    </section>
  )
}

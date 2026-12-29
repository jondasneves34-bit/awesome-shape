import { useLayoutEffect, useRef, useState } from 'preact/hooks'
import gsap from 'gsap'
import { criarPlano, estado, mudar } from '../estado'
import { ligado, temConta } from '../lib/amigos'
import { DORES, EQUIPAMENTOS, ex, incomoda, type Dor } from '../lib/base'
import { useTurma } from '../lib/turma'
import { Logo } from '../ui/Logo'
import { gerar, minutosDe, type Modo, type Objetivo, type Perfil } from '../lib/plano'
import { Botao, calmo, Folha, ir, Passo } from '../ui/pecas'
import { FormConta } from './Perfil'

const PADRAO: Perfil = { objetivo: 'musculo', modo: 'mista', nivel: 1, flexoes: 5, barras: 0, dias: [1, 3, 5], minutos: 45, equip: [], dores: [], restrito: false, sexo: 'male', hora: '18:00' }
export const TUDO = Object.keys(EQUIPAMENTOS)
export const LUGARES: [string, string, string[]][] = [
  ['Academia', 'Todos os equipamentos', TUDO],
  ['Parque', 'Barra fixa e paralelas', ['barrafixa', 'paralelas', 'caixote']],
  ['Casa', 'Marque abaixo o que você tem', ['halter']],
  ['Só o corpo', 'Nenhum equipamento', []],
]
const SAUDE = ['Dor ou aperto no peito com esforço', 'Desmaios ou tonturas fortes', 'Doença do coração, dos rins ou diabetes', 'Pressão alta sem controle', 'Gravidez ou parto recente', 'Cirurgia ou lesão nos últimos 3 meses']
const SEMANA = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']

function Opcoes<T extends string | number>({ lista, valor, muda, nome }: { lista: [T, string, string][]; valor: T; muda: (v: T) => void; nome: string }) {
  return (
    <div class="opcoes" role="radiogroup" aria-label={nome}>
      {lista.map(([v, t, d]) => (
        <button key={v} role="radio" aria-checked={v === valor} onClick={() => muda(v)}><b>{t}</b><span>{d}</span></button>
      ))}
    </div>
  )
}

export function Entrada() {
  const anterior = estado().perfil
  const [p, mudaP] = useState<Perfil>(anterior ?? PADRAO)
  // O plano veio da conta: só falta o que ela não guarda.
  const conferir = !!anterior?.conferir
  const [n, mudaN] = useState(anterior && !conferir ? 1 : 0)
  const [entrando, entra] = useState(false)
  const { aviso, ocupado, faz } = useTurma(false)
  const [adulto, mudaAdulto] = useState(!!anterior)
  const [sinais, mudaSinais] = useState<string[]>([])
  const [respondeuSaude, mudaResp] = useState(false)
  const topo = useRef<HTMLHeadingElement>(null)
  const set = (x: Partial<Perfil>) => mudaP((a) => ({ ...a, ...x }))
  const troca = <T,>(l: T[], v: T) => (l.includes(v) ? l.filter((x) => x !== v) : [...l, v])

  const passos = conferir ? ['dores', 'saude'] : [
    'inicio', 'objetivo', 'modo', 'nivel', ...(p.modo === 'musculacao' ? [] : ['teste']), 'dias', 'minutos', 'lugar', 'dores', 'saude', 'corpo', 'plano',
  ]
  const passo = passos[n]
  // Antes de pintar: depois, o foco no título derrubava um número que já estava sendo digitado.
  useLayoutEffect(() => {
    scrollTo(0, 0)
    topo.current?.focus({ preventScroll: true })
    if (!calmo()) gsap.from('.entrada .conteudo', { x: 36, autoAlpha: 0, duration: 0.35, ease: 'expo.out', clearProps: 'all' })
  }, [passo])

  const pronto = passo === 'inicio' ? adulto : passo === 'dias' ? p.dias.length >= 1 && p.dias.length <= 6 : passo === 'saude' ? respondeuSaude : true
  const plano = passo === 'plano' ? gerar(p) : []

  const avancar = () => {
    if (n < passos.length - 1) return mudaN(n + 1)
    if (!conferir) { criarPlano(p); return ir('/') }
    const { conferir: _, ...certo } = p
    // O plano da conta continua, a menos que a resposta de agora peça outro.
    if (certo.restrito || estado().plano.some((d) => d.itens.some((i) => incomoda(ex(i.ex), certo.dores)))) criarPlano(certo)
    else mudar(() => ({ perfil: certo }))
    ir('/')
  }

  return (
    <main class="entrada">
      {n > 0 && (
        <div class="trilho">
          <button class="voltar" onClick={() => (n === 1 && anterior ? ir('/ajustes/treino') : mudaN(n - 1))} aria-label="Voltar">←</button>
          <div role="progressbar" aria-label="Perguntas" aria-valuemin={0} aria-valuemax={passos.length - 1} aria-valuenow={n}>{passos.slice(1).map((x, i) => <i key={x} class={i < n ? `feito c${i % 4}` : ''} />)}</div>
        </div>
      )}
      <div class="conteudo">
        {passo === 'inicio' && (<>
          <div class="capa" aria-hidden="true">{['vermelha', 'azul', 'amarela', 'verde', 'branca'].map((c, i) => <div key={c} class={`anilha ${c} feita`} style={{ height: `${100 - i * 13}%` }} />)}</div>
          <h1 ref={topo} tabIndex={-1}><Logo grande /></h1>
          <p class="grande">Cada dia que você cumpre encaixa uma anilha na barra. Responda algumas perguntas e receba um treino feito para a sua rotina.</p>
          {localStorage.getItem('awesome-shape-convite') && <p class="faixa-aviso">O convite do seu amigo está guardado. Ele abre assim que você terminar.</p>}
          <label class="marca"><input type="checkbox" checked={adulto} onChange={(e) => mudaAdulto(e.currentTarget.checked)} /><span>Tenho 18 anos ou mais</span></label>
          {ligado && !temConta() && <button class="link" onClick={() => entra(true)}>Já tenho conta</button>}
          <p class="miudo">Suas respostas de saúde ficam só neste aparelho. O app orienta, mas não substitui um profissional de educação física ou de saúde.</p>
        </>)}
        {passo === 'objetivo' && (<>
          <h1 ref={topo} tabIndex={-1}>O que você quer primeiro?</h1>
          <Opcoes<Objetivo> nome="Objetivo" valor={p.objetivo} muda={(objetivo) => set({ objetivo })} lista={[['musculo', 'Ganhar músculo', 'Mais séries, chegando perto do limite'], ['forca', 'Ficar mais forte', 'Cargas altas, poucas repetições e descanso longo'], ['condicionar', 'Perder gordura e ganhar fôlego', 'Descanso curto e um final de cardio'], ['saude', 'Ter saúde e constância', 'O essencial, sem ir ao limite']]} />
        </>)}
        {passo === 'modo' && (<>
          <h1 ref={topo} tabIndex={-1}>Como você gosta de treinar?</h1>
          <Opcoes<Modo> nome="Modalidade" valor={p.modo} muda={(modo) => set({ modo })} lista={[['musculacao', 'Musculação', 'Halteres, barras e máquinas, subindo a carga'], ['calistenia', 'Calistenia', 'Peso do corpo, subindo a dificuldade'], ['mista', 'As duas', 'Barra fixa e flexão junto com pesos']]} />
        </>)}
        {passo === 'nivel' && (<>
          <h1 ref={topo} tabIndex={-1}>Há quanto tempo você treina?</h1>
          <Opcoes<1 | 2 | 3> nome="Experiência" valor={p.nivel} muda={(nivel) => set({ nivel })} lista={[[1, 'Estou começando', 'Nunca treinei ou parei há mais de 6 meses'], [2, 'Já tenho base', 'Treino há mais de 6 meses, com alguma regularidade'], [3, 'Treino há anos', 'Domino os exercícios principais']]} />
        </>)}
        {passo === 'teste' && (<>
          <h1 ref={topo} tabIndex={-1}>Quantas você faz seguidas?</h1>
          <p>Com técnica boa e sem parar. Se não sabe, faça agora ou dê um palpite: o app corrige com o tempo.</p>
          <Passo rotulo="flexões" valor={p.flexoes} muda={(flexoes) => set({ flexoes })} max={100} />
          <Passo rotulo="barras fixas" valor={p.barras} muda={(barras) => set({ barras })} max={50} />
        </>)}
        {passo === 'dias' && (<>
          <h1 ref={topo} tabIndex={-1}>Em que dias dá para treinar?</h1>
          <p>Nos outros dias, cinco minutos de mobilidade mantêm a sequência. Escolha de um a seis.</p>
          <div class="semana">{SEMANA.map((d, i) => <button key={d} aria-pressed={p.dias.includes(i)} aria-label={d} onClick={() => set({ dias: troca(p.dias, i).sort() })}>{d.slice(0, 3)}</button>)}</div>
          <p aria-live="polite">{p.dias.length > 6 ? 'Deixe pelo menos um dia livre: o músculo cresce no descanso.' : `${p.dias.length} ${p.dias.length === 1 ? 'dia' : 'dias'} por semana`}</p>
        </>)}
        {passo === 'minutos' && (<>
          <h1 ref={topo} tabIndex={-1}>Quanto tempo por treino?</h1>
          <Passo rotulo="minutos" valor={p.minutos} muda={(minutos) => set({ minutos })} passo={5} min={15} max={90} />
          <p>Conta aquecimento e descanso. Nos dias corridos haverá uma versão de 10 minutos.</p>
        </>)}
        {passo === 'lugar' && (<>
          <h1 ref={topo} tabIndex={-1}>Onde você treina?</h1>
          <div class="opcoes">{LUGARES.map(([t, d, eq]) => <button key={t} aria-pressed={eq.length === p.equip.length && eq.every((q) => p.equip.includes(q))} onClick={() => set({ equip: eq })}><b>{t}</b><span>{d}</span></button>)}</div>
          <h2>O que você tem à mão</h2>
          <div class="fichas">{TUDO.map((q) => <button key={q} aria-pressed={p.equip.includes(q)} onClick={() => set({ equip: troca(p.equip, q) })}>{EQUIPAMENTOS[q]}</button>)}</div>
        </>)}
        {passo === 'dores' && (<>
          <h1 ref={topo} tabIndex={-1}>Algo incomoda ao se mexer?</h1>
          {conferir && <p class="faixa-aviso">Seu histórico chegou. Faltam duas perguntas, porque dores e saúde não ficam guardadas na conta.</p>}
          <p>O plano evita exercícios que costumam irritar essas regiões. Se nada incomoda, siga em frente.</p>
          <div class="opcoes duas">{(Object.keys(DORES) as Dor[]).map((d) => <button key={d} aria-pressed={p.dores.includes(d)} onClick={() => set({ dores: troca(p.dores, d) })}><b>{DORES[d]}</b></button>)}</div>
        </>)}
        {passo === 'saude' && (<>
          <h1 ref={topo} tabIndex={-1}>Algum destes é o seu caso?</h1>
          <div class="lista-marca">{SAUDE.map((s) => <label key={s} class="marca"><input type="checkbox" checked={sinais.includes(s)} onChange={() => { const l = troca(sinais, s); mudaSinais(l); mudaResp(l.length > 0); set({ restrito: l.length > 0 }) }} /><span>{s}</span></label>)}
            <label class="marca"><input type="checkbox" checked={respondeuSaude && !sinais.length} onChange={(e) => { mudaSinais([]); mudaResp(e.currentTarget.checked); set({ restrito: false }) }} /><span>Nenhum destes</span></label></div>
          {sinais.length > 0 && <p class="alerta" role="alert">Converse com um médico antes de treinar força. Até lá, o app libera só mobilidade leve, e ela já conta para a sequência. Quando tiver liberação, avise em Ajustes.</p>}
        </>)}
        {passo === 'corpo' && (<>
          <h1 ref={topo} tabIndex={-1}>Qual corpo demonstra os exercícios?</h1>
          <Opcoes<Perfil['sexo']> nome="Corpo" valor={p.sexo} muda={(sexo) => set({ sexo })} lista={[['male', 'Masculino', 'Muda só a demonstração em 3D'], ['female', 'Feminino', 'Muda só a demonstração em 3D']]} />
          <label class="campo"><span>A que horas você costuma treinar?</span><input type="time" value={p.hora} onChange={(e) => set({ hora: e.currentTarget.value || '18:00' })} /></label>
        </>)}
        {passo === 'plano' && (<>
          <h1 ref={topo} tabIndex={-1}>{p.restrito ? 'Vamos começar leve' : 'Seu plano está pronto'}</h1>
          {p.restrito ? <p>Todo dia você terá cerca de cinco minutos de mobilidade. O treino de força fica guardado até a liberação do seu médico.</p> : <p>Os treinos seguem esta ordem. Se perder um dia, o próximo treino espera por você.</p>}
          <ol class="resumo">{plano.map((d, i) => <li key={i}><i class={`cor ${d.cor}`} /><div><b>{d.nome}</b><span>{d.itens.slice(0, 3).map((x) => ex(x.ex).n).join(', ')}{d.itens.length > 3 && ` e mais ${d.itens.length - 3}`}</span></div><em>{minutosDe(d.itens)} min</em></li>)}</ol>
          {!p.restrito && <button class="link" onClick={() => { criarPlano(p); ir('/importar') }}>Já tenho um treino pronto</button>}
          {anterior && <p class="miudo">Seu histórico, suas cargas e sua sequência continuam como estão.</p>}
        </>)}
      </div>
      <footer><Botao disabled={!pronto} onClick={avancar}>{passo === 'inicio' ? 'Montar meu treino' : passo === 'plano' ? 'Começar' : 'Continuar'}</Botao></footer>
      <Folha aberta={entrando} fechar={() => entra(false)} titulo="Entrar na conta">
        <p>Seu plano e seu histórico vêm junto.</p>
        {aviso && <p class="faixa-aviso" role="alert">{aviso}</p>}
        <FormConta entrando faz={async (f) => { const ok = await faz(f); if (ok) entra(false); return ok }} ocupado={ocupado} />
      </Folha>
    </main>
  )
}

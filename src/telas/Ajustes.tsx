import { useEffect, useRef, useState } from 'preact/hooks'
import { criarPlano, estado, mudar, useEstado, validar } from '../estado'
import { DORES, type Dor } from '../lib/base'
import { dataDe } from '../lib/sequencia'
import { ir } from '../ui/pecas'

interface Convite extends Event { prompt(): Promise<void> }
let convite: Convite | null = null
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); convite = e as Convite; dispatchEvent(new Event('convite')) })
export const instalado = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true

export function Instalar() {
  const [tem, muda] = useState(!!convite)
  useEffect(() => { const o = () => muda(true); addEventListener('convite', o); return () => removeEventListener('convite', o) }, [])
  if (instalado()) return <p>O app já está instalado neste aparelho.</p>
  if (tem) return <button class="principal" onClick={() => void convite!.prompt().then(() => { convite = null; muda(false) })}>Instalar no celular</button>
  return /iPhone|iPad/.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.userAgent))
    ? <p>No Safari, toque em <b>Compartilhar</b> e depois em <b>Adicionar à Tela de Início</b>. Instale antes de começar a treinar: no iPhone, o app instalado guarda os dados separado do Safari.</p>
    : <p>No menu do navegador, toque em <b>Instalar app</b> ou <b>Adicionar à tela inicial</b>.</p>
}

function baixar(nome: string, tipo: string, texto: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([texto], { type: tipo }))
  a.download = nome
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 10000)
}

export function agenda(hora: string, hoje: string): string {
  const h = hora.replace(':', '')
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Awesome Shape//PT-BR', 'BEGIN:VEVENT', 'UID:treino-diario@awesome-shape', `DTSTAMP:${hoje.replaceAll('-', '')}T000000Z`, `DTSTART:${hoje.replaceAll('-', '')}T${h}00`, 'DURATION:PT15M', 'RRULE:FREQ=DAILY', 'SUMMARY:Hora da sua anilha de hoje', 'DESCRIPTION:Treino ou cinco minutos de mobilidade no Awesome Shape.', 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Hora da sua anilha de hoje', 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n')
}

export function Ajustes() {
  const e = useEstado()
  const p = e.perfil!
  const arquivo = useRef<HTMLInputElement>(null)
  const [aviso, avisa] = useState('')
  const restaurar = async (f?: File) => {
    if (!f) return
    let novo = null
    try { novo = validar(JSON.parse(await f.text())) } catch { /* arquivo que não é JSON */ }
    if (!novo) return avisa('Este arquivo não é um backup válido do Awesome Shape. Nada mudou.')
    if (!confirm(`Trocar os dados deste aparelho pelos do backup? Ele tem ${novo.log.length} registros; aqui há ${e.log.length}.`)) return
    mudar(() => novo)
    avisa('Backup restaurado.')
  }
  return (
    <main class="ajustes">
      <a class="volta" href="#/estatistica">← Estatística</a>
      <h1>Ajustes</h1>
      {aviso && <p class="faixa-aviso" role="status">{aviso}</p>}
      {p.restrito && <section><h2>Liberação médica</h2><p>Seu plano está só com mobilidade por causa das respostas de saúde.</p><button class="principal" onClick={() => { if (confirm('Você conversou com um médico e foi liberado para treinar força?')) { criarPlano({ ...p, restrito: false }); ir('/plano') } }}>Meu médico liberou</button></section>}
      <section><h2>Seu treino</h2><p>Mudou de objetivo, de horário ou de equipamento? Refaça as perguntas. O histórico continua.</p><button class="secundario" onClick={() => ir('/perguntas')}>Refazer as perguntas</button>
        {p.dores.length > 0 && <div class="fichas">{p.dores.map((d: Dor) => <button key={d} onClick={() => { if (confirm(`${DORES[d]} já não incomoda? O plano será refeito.`)) criarPlano({ ...p, dores: p.dores.filter((x) => x !== d) }) }}>{DORES[d]} melhorou</button>)}</div>}</section>
      <section><h2>Aparência</h2><div class="seletor" role="group" aria-label="Aparência">{([['auto', 'Automática'], ['claro', 'Clara'], ['escuro', 'Escura']] as const).map(([t, n]) => <button key={t} aria-pressed={e.tema === t} onClick={() => mudar(() => ({ tema: t }))}>{n}</button>)}</div><p>Automática acompanha o celular.</p></section>
      <section><h2>Demonstração em 3D</h2><div class="seletor"><button aria-pressed={p.sexo === 'male'} onClick={() => mudar(() => ({ perfil: { ...p, sexo: 'male' } }))}>Masculino</button><button aria-pressed={p.sexo === 'female'} onClick={() => mudar(() => ({ perfil: { ...p, sexo: 'female' } }))}>Feminino</button></div></section>
      <section><h2>Lembrete diário</h2><p>Cria um aviso que se repete no calendário do celular.</p><label class="campo"><span>Horário</span><input type="time" value={p.hora} onChange={(x) => x.currentTarget.value && mudar(() => ({ perfil: { ...p, hora: x.currentTarget.value } }))} /></label><button class="secundario" onClick={() => baixar('awesome-shape-lembrete.ics', 'text/calendar', agenda(p.hora, dataDe()))}>Pôr no calendário</button></section>
      <section><h2>Backup</h2><p>Seus treinos e suas medidas existem só neste aparelho. Guarde uma cópia antes de trocar de celular ou limpar o navegador.</p>
        <div class="dupla"><button class="secundario" onClick={() => baixar(`awesome-shape-${dataDe()}.json`, 'application/json', JSON.stringify(estado()))}>Salvar cópia</button><button class="secundario" onClick={() => arquivo.current!.click()}>Restaurar</button></div>
        <input ref={arquivo} type="file" accept="application/json,.json" hidden aria-label="Arquivo de backup" onChange={(x) => { void restaurar(x.currentTarget.files?.[0]); x.currentTarget.value = '' }} /></section>
      <section><h2>Instalar</h2><Instalar /></section>
      <section><h2>De onde vem</h2>
        <p>Corpo 3D, músculos e erros: <a href="https://github.com/cihataykas/talktofit-3d-exercises">TalkToFit</a>, licença MIT. Máquinas: <a href="https://github.com/devteamdrew/gym3d">gym3d</a>, licença MIT.</p>
        <p>Nomes, descrições e equipamentos: dados de exercícios por <a href="https://movekit.com">MoveKit</a>, <a href="https://creativecommons.org/licenses/by/4.0/deed.pt-br">CC BY 4.0</a>, adaptados.</p>
        <p>Animações extras: <a href="https://github.com/RomashkaHEHE/workout-motion-gifs">workout-motion-gifs</a>, CC0. Fontes: <a href="./licencas/Archivo-OFL.txt">Archivo</a> e <a href="./licencas/Literata-OFL.txt">Literata</a>, OFL 1.1. Movimento da interface: <a href="https://gsap.com">GSAP</a>.</p>
        <p>Licenças completas: <a href="./data/LICENSE.txt">TalkToFit</a> e <a href="./data/equipment/gym3d-LICENSE.txt">gym3d</a>.</p>
        <p>Regras de treino: <a href="https://pubmed.ncbi.nlm.nih.gov/41843416/">ACSM, 2026</a>; <a href="https://pubmed.ncbi.nlm.nih.gov/41343037/">volume e frequência, 2026</a>; <a href="https://pubmed.ncbi.nlm.nih.gov/38970765/">proximidade da falha, 2024</a>; <a href="https://pubmed.ncbi.nlm.nih.gov/39205815/">descanso, 2024</a>; <a href="https://pubmed.ncbi.nlm.nih.gov/34880497/">volta ao treino, 2021</a>.</p></section>
      <section><button class="link apagar" onClick={() => { if (confirm('Apagar todos os seus dados deste aparelho? Sem backup, não há como recuperar.')) { localStorage.removeItem('awesome-shape'); localStorage.removeItem('awesome-shape-ilegivel'); location.hash = ''; location.reload() } }}>Apagar meus dados</button></section>
    </main>
  )
}

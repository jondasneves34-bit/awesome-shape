import { useEffect, useRef, useState } from 'preact/hooks'
import { criarPlano, estado, mudar, useEstado, validar } from '../estado'
import { DORES, type Dor } from '../lib/base'
import { apagarTudo } from '../lib/midia'
import { planilha } from '../lib/planilha'
import { ANILHAS } from '../lib/treino'
import { baixar } from '../ui/Arquivo'
import { Importar } from './Importar'
import { dataDe } from '../lib/sequencia'
import { Botao, Seletor, ir } from '../ui/pecas'

interface Convite extends Event { prompt(): Promise<void> }
let convite: Convite | null = null
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); convite = e as Convite; dispatchEvent(new Event('convite')) })
export const instalado = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true

export function Instalar() {
  const [tem, muda] = useState(!!convite)
  useEffect(() => { const o = () => muda(true); addEventListener('convite', o); return () => removeEventListener('convite', o) }, [])
  if (instalado()) return <p>O app já está instalado neste aparelho.</p>
  if (tem) return <Botao onClick={() => void convite!.prompt().then(() => { convite = null; muda(false) })}>Instalar no celular</Botao>
  return /iPhone|iPad/.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.userAgent))
    ? <p>No Safari, toque em <b>Compartilhar</b> e depois em <b>Adicionar à Tela de Início</b>. Instale antes de começar a treinar: no iPhone, o app instalado guarda os dados separado do Safari.</p>
    : <p>No menu do navegador, toque em <b>Instalar app</b> ou <b>Adicionar à tela inicial</b>.</p>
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
      {p.restrito && <section><h2>Liberação médica</h2><p>Seu plano está só com mobilidade por causa das respostas de saúde.</p><Botao onClick={() => { if (confirm('Você conversou com um médico e foi liberado para treinar força?')) { criarPlano({ ...p, restrito: false }); ir('/plano') } }}>Meu médico liberou</Botao></section>}
      <section><h2>Seu treino</h2><p>Mudou de objetivo, de horário ou de equipamento? Refaça as perguntas. O histórico continua.</p><Botao leve onClick={() => ir('/perguntas')}>Refazer as perguntas</Botao>
        {p.dores.length > 0 && <div class="fichas">{p.dores.map((d: Dor) => <button key={d} onClick={() => { if (confirm(`${DORES[d]} já não incomoda? O plano será refeito.`)) criarPlano({ ...p, dores: p.dores.filter((x) => x !== d) }) }}>{DORES[d]} melhorou</button>)}</div>}</section>
      <section><h2>Aparência</h2><Seletor rotulo="Aparência" valor={e.tema} muda={(tema) => mudar(() => ({ tema }))} opcoes={[['auto', 'Automática'], ['claro', 'Clara'], ['escuro', 'Escura']]} /><p>Automática acompanha o celular.</p></section>
      <section><h2>Demonstração em 3D</h2><Seletor rotulo="Demonstração em 3D" valor={p.sexo} muda={(sexo) => mudar(() => ({ perfil: { ...p, sexo } }))} opcoes={[['male', 'Masculino'], ['female', 'Feminino']]} /></section>
      <section><h2>Esforço por série</h2><p>Depois de cada série, o app pergunta quantas repetições ainda dava. Fica no histórico e não muda as cargas.</p><Seletor rotulo="Esforço por série" valor={e.esforco ? 'sim' : 'nao'} muda={(v) => mudar(() => ({ esforco: v === 'sim' }))} opcoes={[['nao', 'Não perguntar'], ['sim', 'Perguntar']]} /></section>
      <section><h2>Semana leve</h2><p>Uma semana com metade das séries e 10% menos peso, sem mexer na sua progressão. Escolha de quantas em quantas semanas ela vem.</p><Seletor rotulo="Semana leve" valor={String(e.leve?.cada ?? 0)} muda={(v) => mudar(() => ({ leve: Number(v) ? { cada: Number(v), de: dataDe() } : null }))} opcoes={[['0', 'Nunca'], ['4', 'A cada 4'], ['6', 'A cada 6'], ['8', 'A cada 8']]} /></section>
      <section><h2>Suas anilhas</h2><p>Quantos pares há onde você treina. Serve para o botão "Montar a barra", no treino.</p>
        <details><summary>Barra de {e.ferro.barra} kg e {Object.values(e.ferro.pares).reduce((t, n) => t + n, 0)} pares</summary><div class="linhas">{ANILHAS.map((n) => { const nome = `${String(n).replace('.', ',')} kg`; return <label key={n} class="linha escolhe"><span>{nome}</span><select aria-label={`Pares de ${nome}`} value={e.ferro.pares[n] ?? 0} onChange={(x) => { const v = Number(x.currentTarget.value); mudar((s) => ({ ferro: { ...s.ferro, pares: { ...s.ferro.pares, [n]: v } } })) }}>{Array.from({ length: 11 }, (_, k) => <option key={k} value={k}>{k === 1 ? '1 par' : `${k} pares`}</option>)}</select></label> })}</div></details></section>
      <section><h2>Lembrete diário</h2><p>Cria um aviso que se repete no calendário do celular.</p><label class="campo"><span>Horário</span><input type="time" value={p.hora} onChange={(x) => x.currentTarget.value && mudar(() => ({ perfil: { ...p, hora: x.currentTarget.value } }))} /></label><Botao leve onClick={() => baixar('awesome-shape-lembrete.ics', 'text/calendar', agenda(p.hora, dataDe()))}>Pôr no calendário</Botao></section>
      <section><h2>Backup</h2><p>Seus treinos e suas medidas existem só neste aparelho. Guarde uma cópia antes de trocar de celular ou limpar o navegador. Fotos e vídeos não entram nela.</p>
        <div class="dupla"><Botao leve onClick={() => baixar(`awesome-shape-${dataDe()}.json`, 'application/json', JSON.stringify(estado()))}>Salvar cópia</Botao><Botao leve onClick={() => arquivo.current!.click()}>Restaurar</Botao></div>
        <input ref={arquivo} type="file" accept="application/json,.json" hidden aria-label="Arquivo de backup" onChange={(x) => { void restaurar(x.currentTarget.files?.[0]); x.currentTarget.value = '' }} /></section>
      <section><h2>Planilha e outros apps</h2><p>Leve seu histórico para uma planilha, ou traga o que você já registrou em outro app.</p>
        <Botao leve disabled={!e.log.length} onClick={() => baixar(`awesome-shape-${dataDe()}.csv`, 'text/csv;charset=utf-8', planilha(e.log))}>Salvar planilha</Botao><Importar avisa={(t) => { avisa(t); scrollTo(0, 0) }} /></section>
      <section><h2>Instalar</h2><Instalar /></section>
      <section><h2>De onde vem</h2>
        <p>Corpo 3D, músculos e erros: <a href="https://github.com/cihataykas/talktofit-3d-exercises">TalkToFit</a>, licença MIT. Máquinas: <a href="https://github.com/devteamdrew/gym3d">gym3d</a>, licença MIT. Efeito de vidro: <a href="https://github.com/bilalgursen/liquid-glass">Liquid Glass UI</a>, licença MIT.</p>
        <p>Nomes, descrições e equipamentos: dados de exercícios por <a href="https://movekit.com">MoveKit</a>, <a href="https://creativecommons.org/licenses/by/4.0/deed.pt-br">CC BY 4.0</a>, adaptados.</p>
        <p>Animações extras: <a href="https://github.com/RomashkaHEHE/workout-motion-gifs">workout-motion-gifs</a>, CC0. Fontes: <a href="./licencas/Archivo-OFL.txt">Archivo</a> e <a href="./licencas/Literata-OFL.txt">Literata</a>, OFL 1.1. Movimento da interface: <a href="https://gsap.com">GSAP</a>.</p>
        <p>Leitura de PDF: <a href="https://github.com/mozilla/pdf.js">PDF.js</a>. Leitura de fotos: <a href="https://github.com/naptha/tesseract.js">Tesseract.js</a>. Os dois com licença Apache 2.0.</p>
        <p>Licenças completas: <a href="./data/LICENSE.txt">TalkToFit</a> e <a href="./data/equipment/gym3d-LICENSE.txt">gym3d</a>.</p>
        <p>Regras de treino: <a href="https://pubmed.ncbi.nlm.nih.gov/41843416/">ACSM, 2026</a>; <a href="https://pubmed.ncbi.nlm.nih.gov/41343037/">volume e frequência, 2026</a>; <a href="https://pubmed.ncbi.nlm.nih.gov/38970765/">proximidade da falha, 2024</a>; <a href="https://pubmed.ncbi.nlm.nih.gov/39205815/">descanso, 2024</a>; <a href="https://pubmed.ncbi.nlm.nih.gov/34880497/">volta ao treino, 2021</a>.</p></section>
      <section><button class="link apagar" onClick={() => { if (confirm('Apagar todos os seus dados deste aparelho? Sem backup, não há como recuperar.')) { localStorage.removeItem('awesome-shape'); localStorage.removeItem('awesome-shape-ilegivel'); void apagarTudo().catch(() => alert('As fotos não puderam ser apagadas. Limpe os dados do site no navegador.')).then(() => { location.hash = ''; location.reload() }) } }}>Apagar meus dados</button></section>
    </main>
  )
}

import type { ComponentChildren } from 'preact'
import { useEffect, useRef, useState } from 'preact/hooks'
import { criarPlano, estado, mudar, useEstado, validar } from '../estado'
import { aparecerNaBusca, apagarConta, ligado, limparUsuario, mostrarNumeros, sair, temConta, trocarSenha, trocarUsuario, usuarioValido } from '../lib/amigos'
import { DORES, type Dor } from '../lib/base'
import { apagarTudo } from '../lib/midia'
import { planilha } from '../lib/planilha'
import { ANILHAS } from '../lib/treino'
import { useTurma } from '../lib/turma'
import { baixar } from '../ui/Arquivo'
import { Importar } from './Importar'
import { AbasPerfil } from './Perfil'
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

function Grupo({ id, nome, dica, aberto, children }: { id: string; nome: string; dica: string; aberto?: string; children: ComponentChildren }) {
  return <section class="grupo"><details open={aberto === id}><summary><span><b>{nome}</b>{dica}</span></summary>{children}</details></section>
}

/** Tudo o que diz respeito ao servidor: usuário, senha, o que aparece e a exclusão. */
function Conta({ avisa }: { avisa: (t: string) => void }) {
  const e = useEstado()
  const { turma, aviso, ocupado, faz } = useTurma(temConta())
  const [usuario, mudaU] = useState('')
  const [senha, mudaS] = useState('')
  const u = limparUsuario(usuario)
  if (!turma) return turma === undefined && temConta() ? <p>{aviso || 'Carregando…'}</p> : <><p>Você ainda não tem conta. O app funciona sem ela; a conta serve para treinar com amigos.</p><Botao leve href="#/perfil">Criar conta ou entrar</Botao></>
  const { eu } = turma
  const acao = (f: () => Promise<string>) => void faz(async () => { avisa(await f()) })
  return (<>
    {aviso && <p class="faixa-aviso" role="alert">{aviso}</p>}
    {eu.usuario ? <>
      <p>Você é <b>@{eu.usuario}</b>.</p>
      <details><summary>Trocar usuário</summary><form class="pilha" onSubmit={(x) => { x.preventDefault(); acao(async () => { await trocarUsuario(u); mudaU(''); return `Agora você é @${u}. Links antigos deixam de funcionar.` }) }}>
        <label class="campo"><span>Novo usuário</span><input value={usuario} maxLength={21} autocomplete="off" autocapitalize="none" spellcheck={false} onInput={(x) => mudaU(x.currentTarget.value)} /></label>
        <Botao leve disabled={ocupado || !usuarioValido(u) || u === eu.usuario}>Salvar usuário</Botao></form></details>
      <details><summary>Trocar senha</summary><form class="pilha" onSubmit={(x) => { x.preventDefault(); acao(async () => { await trocarSenha(senha); mudaS(''); return 'Senha trocada.' }) }}>
        <label class="campo"><span>Nova senha</span><input type="password" value={senha} maxLength={72} autocomplete="new-password" onInput={(x) => mudaS(x.currentTarget.value)} /></label>
        <Botao leve disabled={ocupado || senha.length < 8}>Salvar senha</Botao></form></details>
      <label class="marca"><input type="checkbox" checked={eu.na_busca !== false} disabled={ocupado} onChange={() => acao(async () => { const sim = eu.na_busca === false; await aparecerNaBusca(eu.id, sim); return sim ? 'Você aparece na busca.' : 'Você saiu da busca. Seu link continua funcionando.' })} /><span>Aparecer na busca por nome ou usuário</span></label>
    </> : <><p>Sua conta ainda não tem usuário nem senha.</p><Botao leve href="#/perfil">Escolher usuário</Botao></>}
    {turma.grupos && <label class="marca"><input type="checkbox" checked={e.comparar} disabled={ocupado} onChange={() => acao(async () => { const sim = !e.comparar; await mostrarNumeros(eu.id, e, sim); return sim ? 'Comparação ligada.' : 'Comparação desligada. Seus números saíram do servidor.' })} /><span>Comparar números com amigos e grupos</span></label>}
    <p class="miudo">Comparar mostra dias, carga, repetições, tempo e recordes. Peso do corpo e saúde nunca saem do aparelho.</p>
    {eu.usuario && <Botao leve disabled={ocupado} onClick={() => { if (confirm('Sair da conta neste aparelho? Seus treinos continuam aqui.')) acao(async () => { await sair(); return 'Você saiu da conta.' }) }}>Sair da conta</Botao>}
    <button class="link apagar" disabled={ocupado} onClick={() => { if (confirm('Apagar sua conta? Seu usuário, seus amigos e seus grupos somem do servidor, sem volta. Os treinos continuam neste aparelho.')) acao(async () => { await apagarConta(); mudar(() => ({ comparar: false })); return 'Conta apagada.' }) }}>Apagar conta</button>
  </>)
}

export function Ajustes({ grupo }: { grupo?: string }) {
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
      <h1>Ajustes</h1>
      <AbasPerfil atual="ajustes" />
      {aviso && <p class="faixa-aviso" role="status">{aviso}</p>}
      {p.restrito && <section><h2>Liberação médica</h2><p>Seu plano está só com mobilidade por causa das respostas de saúde.</p><Botao onClick={() => { if (confirm('Você conversou com um médico e foi liberado para treinar força?')) { criarPlano({ ...p, restrito: false }); ir('/plano') } }}>Meu médico liberou</Botao></section>}
      <Grupo id="treino" nome="Treino" dica="Perguntas, esforço, semana leve, anilhas e lembrete" aberto={grupo}>
        <h3>Seu treino</h3><p>Mudou de objetivo, de horário ou de equipamento? Refaça as perguntas. O histórico continua.</p><Botao leve onClick={() => ir('/perguntas')}>Refazer as perguntas</Botao>
        {p.dores.length > 0 && <div class="fichas">{p.dores.map((d: Dor) => <button key={d} onClick={() => { if (confirm(`${DORES[d]} já não incomoda? O plano será refeito.`)) criarPlano({ ...p, dores: p.dores.filter((x) => x !== d) }) }}>{DORES[d]} melhorou</button>)}</div>}
        <h3>Esforço por série</h3><p>Depois de cada série, o app pergunta quantas repetições ainda dava. Fica no histórico e não muda as cargas.</p><Seletor rotulo="Esforço por série" valor={e.esforco ? 'sim' : 'nao'} muda={(v) => mudar(() => ({ esforco: v === 'sim' }))} opcoes={[['nao', 'Não perguntar'], ['sim', 'Perguntar']]} />
        <h3>Semana leve</h3><p>Uma semana com metade das séries e 10% menos peso, sem mexer na sua progressão. Escolha de quantas em quantas semanas ela vem.</p><Seletor rotulo="Semana leve" valor={String(e.leve?.cada ?? 0)} muda={(v) => mudar(() => ({ leve: Number(v) ? { cada: Number(v), de: dataDe() } : null }))} opcoes={[['0', 'Nunca'], ['4', 'A cada 4'], ['6', 'A cada 6'], ['8', 'A cada 8']]} />
        <h3>Suas anilhas</h3><p>Quantos pares há onde você treina. Serve para o botão "Montar a barra", no treino.</p>
        <details><summary>Barra de {e.ferro.barra} kg e {Object.values(e.ferro.pares).reduce((t, n) => t + n, 0)} pares</summary><div class="linhas">{ANILHAS.map((n) => { const nome = `${String(n).replace('.', ',')} kg`; return <label key={n} class="linha escolhe"><span>{nome}</span><select aria-label={`Pares de ${nome}`} value={e.ferro.pares[n] ?? 0} onChange={(x) => { const v = Number(x.currentTarget.value); mudar((s) => ({ ferro: { ...s.ferro, pares: { ...s.ferro.pares, [n]: v } } })) }}>{Array.from({ length: 11 }, (_, k) => <option key={k} value={k}>{k === 1 ? '1 par' : `${k} pares`}</option>)}</select></label> })}</div></details>
        <h3>Lembrete diário</h3><p>Cria um aviso que se repete no calendário do celular.</p><label class="campo"><span>Horário</span><input type="time" value={p.hora} onChange={(x) => x.currentTarget.value && mudar(() => ({ perfil: { ...p, hora: x.currentTarget.value } }))} /></label><Botao leve onClick={() => baixar('awesome-shape-lembrete.ics', 'text/calendar', agenda(p.hora, dataDe()))}>Pôr no calendário</Botao>
      </Grupo>
      <Grupo id="aparencia" nome="Aparência" dica="Claro ou escuro e corpo em 3D" aberto={grupo}>
        <h3>Cores</h3><Seletor rotulo="Aparência" valor={e.tema} muda={(tema) => mudar(() => ({ tema }))} opcoes={[['auto', 'Automática'], ['claro', 'Clara'], ['escuro', 'Escura']]} /><p>Automática acompanha o celular.</p>
        <h3>Demonstração em 3D</h3><Seletor rotulo="Demonstração em 3D" valor={p.sexo} muda={(sexo) => mudar(() => ({ perfil: { ...p, sexo } }))} opcoes={[['male', 'Masculino'], ['female', 'Feminino']]} />
      </Grupo>
      {ligado && <Grupo id="conta" nome="Conta" dica="Usuário, senha, privacidade e exclusão" aberto={grupo}><Conta avisa={(t) => { avisa(t); scrollTo(0, 0) }} /></Grupo>}
      <Grupo id="dados" nome="Dados" dica="Backup, planilha e apagar tudo" aberto={grupo}>
        <h3>Backup</h3><p>Seus treinos e suas medidas existem só neste aparelho. Guarde uma cópia antes de trocar de celular ou limpar o navegador. Fotos e vídeos não entram nela.</p>
        <div class="dupla"><Botao leve onClick={() => baixar(`awesome-shape-${dataDe()}.json`, 'application/json', JSON.stringify(estado()))}>Salvar cópia</Botao><Botao leve onClick={() => arquivo.current!.click()}>Restaurar</Botao></div>
        <input ref={arquivo} type="file" accept="application/json,.json" hidden aria-label="Arquivo de backup" onChange={(x) => { void restaurar(x.currentTarget.files?.[0]); x.currentTarget.value = '' }} />
        <h3>Planilha e outros apps</h3><p>Leve seu histórico para uma planilha, ou traga o que você já registrou em outro app.</p>
        <Botao leve disabled={!e.log.length} onClick={() => baixar(`awesome-shape-${dataDe()}.csv`, 'text/csv;charset=utf-8', planilha(e.log))}>Salvar planilha</Botao><Importar avisa={(t) => { avisa(t); scrollTo(0, 0) }} />
        <h3>Apagar</h3><p>Apaga os treinos, as medidas e as fotos deste aparelho.{ligado && temConta() && ' Sua conta continua no servidor: para apagar também, vá em Conta.'}</p><button class="link apagar" onClick={() => { if (confirm('Apagar todos os seus dados deste aparelho? Sem backup, não há como recuperar.')) { localStorage.removeItem('awesome-shape'); localStorage.removeItem('awesome-shape-ilegivel'); void apagarTudo().catch(() => alert('As fotos não puderam ser apagadas. Limpe os dados do site no navegador.')).then(() => { location.hash = ''; location.reload() }) } }}>Apagar meus dados</button>
      </Grupo>
      <Grupo id="sobre" nome="Sobre o app" dica="Instalar, fontes e licenças" aberto={grupo}>
        <h3>Instalar</h3><Instalar />
        <h3>De onde vem</h3>
        <p>Corpo 3D, músculos e erros: <a href="https://github.com/cihataykas/talktofit-3d-exercises">TalkToFit</a>, licença MIT. Máquinas: <a href="https://github.com/devteamdrew/gym3d">gym3d</a>, licença MIT. Efeito de vidro: <a href="https://github.com/bilalgursen/liquid-glass">Liquid Glass UI</a>, licença MIT.</p>
        <p>Nomes, descrições e equipamentos: dados de exercícios por <a href="https://movekit.com">MoveKit</a>, <a href="https://creativecommons.org/licenses/by/4.0/deed.pt-br">CC BY 4.0</a>, adaptados.</p>
        <p>Animações extras: <a href="https://github.com/RomashkaHEHE/workout-motion-gifs">workout-motion-gifs</a>, CC0. Fontes: <a href="./licencas/Archivo-OFL.txt">Archivo</a> e <a href="./licencas/Literata-OFL.txt">Literata</a>, OFL 1.1. Movimento da interface: <a href="https://gsap.com">GSAP</a>. Guia de espaço e contraste: <a href="https://github.com/VoltAgent/awesome-design-md">awesome-design-md</a>, licença MIT.</p>
        <p>Leitura de PDF: <a href="https://github.com/mozilla/pdf.js">PDF.js</a>. Leitura de fotos: <a href="https://github.com/naptha/tesseract.js">Tesseract.js</a>. Os dois com licença Apache 2.0.</p>
        <p>Licenças completas: <a href="./data/LICENSE.txt">TalkToFit</a> e <a href="./data/equipment/gym3d-LICENSE.txt">gym3d</a>.</p>
        <p>Regras de treino: <a href="https://pubmed.ncbi.nlm.nih.gov/41843416/">ACSM, 2026</a>; <a href="https://pubmed.ncbi.nlm.nih.gov/41343037/">volume e frequência, 2026</a>; <a href="https://pubmed.ncbi.nlm.nih.gov/38970765/">proximidade da falha, 2024</a>; <a href="https://pubmed.ncbi.nlm.nih.gov/39205815/">descanso, 2024</a>; <a href="https://pubmed.ncbi.nlm.nih.gov/34880497/">volta ao treino, 2021</a>.</p>
      </Grupo>
    </main>
  )
}

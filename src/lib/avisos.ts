import type { Estado } from '../estado'
import { previstos, semana, temDiaFixo } from './agenda'
import { minutosDe } from './plano'
import { corrente, dataDe, somar } from './sequencia'

/** O que a pessoa pode ligar e desligar. `amigos` sai do servidor; os outros são marcados aqui. */
export type TipoAviso = 'treino' | 'sequencia' | 'volta' | 'semana' | 'amigos'
export type Avisos = Record<TipoAviso, boolean>
export const TODOS_AVISOS: Avisos = { treino: true, sequencia: true, volta: true, semana: true, amigos: true }
export const NOMES_AVISOS: [TipoAviso, string, string][] = [
  ['treino', 'Hora do treino', 'Nos dias do seu plano, no seu horário'],
  ['sequencia', 'Sequência em risco', 'Na última noite para salvar os dias seguidos'],
  ['volta', 'Saudade', 'Se você sumir: quatro mensagens em um mês, e chega'],
  ['semana', 'Resumo da semana', 'Domingo, às 19 h'],
  ['amigos', 'Amigos', 'Pedidos, treinos recebidos e convites de grupo'],
]
export interface Aviso { tipo: Exclude<TipoAviso, 'amigos'>; /** Treinar neste dia cancela o aviso. */ dia: string | null; quando: string; titulo: string; texto: string; rota: string }

type Fala = [titulo: string, texto: string]
// Graça com a barra, com o sofá e com o app. Nunca com o corpo, a força ou a falta de quem lê.
const TREINO: ((nome: string, min: number) => Fala)[] = [
  (n) => [`Hoje tem ${n}`, 'A barra perguntou por você. Falei que você já estava a caminho.'],
  (n) => [`Reunião marcada: você e ${n}`, 'Esta não dava para resolver por e-mail.'],
  (n) => [`Bora de ${n}?`, 'O sofá entende. Ele vai estar no mesmo lugar quando você voltar.'],
  (n) => [`Seu pedido chegou: ${n}`, 'Entrega grátis. A parte pesada fica com você.'],
  (n, m) => [`${n}, uns ${m} minutos`, 'Tem gente que demora mais escolhendo o que ver na TV.'],
  (n) => [`Hora de ${n}`, 'Bateu preguiça? Aperte "Só tenho 10 minutos". Ela nem percebe.'],
  (n) => [`${n} na agenda`, 'O treino não vai se fazer sozinho. Já pedi com jeito.'],
]
const LEVE: Fala[] = [
  ['Cinco minutos de mobilidade', 'Suas articulações mandaram um abraço. Meio duro, mas mandaram.'],
  ['Hora de se espreguiçar com método', 'Parece preguiça, conta como treino. Aproveite a brecha.'],
]
const RISCO: ((dias: number) => Fala)[] = [
  (n) => [`Seus ${n} dias estão na beirada`, 'Cinco minutos de mobilidade seguram a barra. Vale de pijama.'],
  (n) => [`Operação salvar ${n} dias`, 'Missão: cinco minutos no chão da sala. Equipamento: você.'],
  (n) => [`${n} dias seguidos pedem reforço`, 'A barra fecha à meia-noite e não aceita atestado. Cinco minutos resolvem.'],
]
const VOLTA: Record<number, Fala> = {
  3: ['A barra perguntou de você', 'Falei que você estava descansando com muita dedicação. Voltar hoje rende uma presilha.'],
  7: ['As anilhas fizeram uma amiga', 'É a poeira. Dez minutos de treino e elas se afastam.'],
  15: ['Vaga aberta: levantar peso', 'Exige experiência, e você já tem. O horário é o que você quiser.'],
  30: ['Última mensagem, prometo', 'Depois desta eu fico quieto. A barra continua no mesmo lugar, e seu histórico também.'],
}
/** Para quem montou o plano e ainda não começou. */
const ESTREIA: Record<number, Fala> = {
  3: ['Sua barra ainda está vazia', 'Ela diz que não tem pressa, mas não para de olhar para a porta.'],
  7: ['O primeiro treino é o mais leve', 'Porque depois dele você vai querer pôr mais peso. Comece com 10 minutos.'],
  30: ['Última mensagem, prometo', 'Depois desta eu fico quieto. Seu plano continua montado, esperando a estreia.'],
}
const EMBLEMA: Record<number, string> = { 25: 'Ferro Quente', 50: 'Forja Acesa', 100: 'Aço Temperado', 365: 'Lenda da Forja' }

/** Muda a cada dia e não muda quando a agenda é refeita. */
const doDia = <T,>(l: T[], d: string): T => l[Math.round(Date.parse(`${d}T12:00Z`) / 864e5) % l.length]
const DIAS = 31

/** Avisos do próximo mês, supondo que a pessoa não treine mais. Cada treino refaz a lista. */
export function planejar(e: Estado, agora = new Date()): Aviso[] {
  const p = e.perfil
  if (!p) return []
  const hoje = dataDe(agora)
  const lista: Aviso[] = []
  const poe = (tipo: Aviso['tipo'], d: string, hora: string, [titulo, texto]: Fala, rota = '/') => {
    const quando = new Date(`${d}T${hora}:00`)
    if (e.avisos[tipo] && quando > agora) lista.push({ tipo, dia: tipo === 'semana' ? null : d, quando: quando.toISOString(), titulo: titulo.slice(0, 80), texto, rota })
  }
  const feitos = [...new Set(e.log.map((s) => s.d))].sort()
  const ultimo = feitos.at(-1)
  const seguidos = corrente({ feitos, seguros: e.seguros }, hoje).length
  // Último dia em que a sequência ainda se salva, contando as presilhas.
  const limite = seguidos ? somar([...feitos, ...e.seguros].filter((d) => d <= hoje).sort().at(-1)!, 1 + e.presilhas) : ''
  const saudades = new Map(Object.entries(ultimo ? VOLTA : ESTREIA).map(([n, f]) => [somar(ultimo ?? hoje, Number(n)), f]))

  // Hora do treino: uma semana à frente. Quem some por mais que isso recebe só as mensagens de saudade.
  const fila = previstos(e, hoje, 8)
  const fixo = temDiaFixo(e.plano)
  const proximo = feitos.includes(hoje) ? somar(hoje, 1) : hoje
  for (const [d, x] of fila) {
    if (x.tipo === 'descanso' || (d === hoje && feitos.includes(hoje)) || (saudades.has(d) && d > limite && e.avisos.volta)) continue
    // Sem dia fixo, o treino da vez espera: amanhã ainda é ele.
    const dia = x.tipo === 'agenda' || fixo || !e.plano.length ? x.dia : e.plano[e.prox % e.plano.length]
    const n = seguidos + 1
    const fala: Fala = d === proximo && EMBLEMA[n] ? [`Hoje sai o emblema ${EMBLEMA[n]}`, `São ${n} dias seguidos. Você do primeiro dia pediria autógrafo.`]
      : d === proximo && n % 7 === 0 ? ['Hoje fecha a barra', 'Falta uma anilha. Largar as outras seis esperando seria maldade.']
      : p.restrito || dia.cor === 'branca' ? doDia(LEVE, d) : doDia(TREINO, d)(dia.nome.length > 40 ? 'treino' : dia.nome, minutosDe(dia.itens))
    poe('treino', d, p.hora, fala, '/comecar')
  }

  // À noite, mas nunca em cima da hora do treino nem depois das 22 h.
  const [h, m] = p.hora.split(':').map(Number)
  const min = Math.min(22 * 60, Math.max(20 * 60 + 30, h * 60 + m + 90))
  if (seguidos >= 2 && limite >= hoje) poe('sequencia', limite, `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`, doDia(RISCO, limite)(seguidos), '/comecar')

  // Enquanto a sequência se salva, ainda não é saudade.
  for (const [d, f] of saudades) if (d > limite && d >= hoje && d <= somar(hoje, DIAS)) poe('volta', d, p.hora, f, '/comecar')

  const dias = semana(hoje), treinos = e.log.filter((s) => s.tipo !== 'mobilidade' && dias.includes(s.d)).length
  if (treinos && dias[6] !== limite) {
    poe('semana', dias[6], '19:00', [`Semana fechada: ${treinos === 1 ? '1 treino' : `${treinos} treinos`}`, treinos >= Math.max(2, p.dias.length) ? 'Plano cumprido de ponta a ponta. Pode contar vantagem, eu deixo.' : treinos === 1 ? 'Um é infinitamente mais que zero. A matemática está do seu lado.' : 'Se perguntarem, foi fácil. Seu segredo está bem guardado comigo.'], '/estatistica')
  }
  return lista.sort((a, b) => a.quando.localeCompare(b.quando))
}

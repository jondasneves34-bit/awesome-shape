import type { Cor } from '../lib/plano'

/** O que aparece no cartão. Nada de peso do corpo: ele sai do celular para o mundo. */
export interface Cartao { titulo: string; nome: string; data: string; cor: Cor; numeros: [valor: string, nome: string][]; linhas: [string, string][]; recorde: string }
export type Formato = 'story' | 'feed'
export const TAMANHO: Record<Formato, [number, number]> = { story: [1080, 1920], feed: [1080, 1350] }
const FUNDO: Record<Cor, [string, string]> = { vermelha: ['#c3161c', '#5e070b'], azul: ['#1c4fa8', '#0a1f49'], amarela: ['#a86a00', '#3f2600'], verde: ['#0c6b3a', '#04301a'], branca: ['#3a4350', '#12161c'] }
const AMARELO = '#ffd21f', ESCURO = '#14171c'

type Foto = HTMLCanvasElement
/** Lê a foto escolhida, já reduzida para não pesar na memória. */
export async function abrirFoto(f: File): Promise<Foto> {
  const img = await createImageBitmap(f)
  const k = Math.min(1, 2200 / Math.max(img.width, img.height))
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(img.width * k))
  c.height = Math.max(1, Math.round(img.height * k))
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
  img.close()
  return c
}

const fonte = (peso: number, px: number, largura = 'expanded') => `${largura} ${peso} ${px}px Archivo, system-ui, sans-serif`
const carregadas = () => Promise.all([fonte(900, 100), fonte(700, 40, 'normal')].map((f) => document.fonts.load(f, 'Áç0'))).catch(() => {})

export async function desenhar(c: HTMLCanvasElement, d: Cartao, formato: Formato, foto: Foto | null, posicao: number) {
  await carregadas()
  const [L, A] = TAMANHO[formato]
  c.width = L
  c.height = A
  const g = c.getContext('2d')!
  const M = 76, util = L - 2 * M
  /** Maior corpo de letra que cabe na largura. */
  const cabe = (texto: string, largura: number, peso: number, px: number, larga = 'expanded') => { g.font = fonte(peso, px, larga); const w = g.measureText(texto).width; const t = w > largura ? Math.floor((px * largura) / w) : px; g.font = fonte(peso, t, larga); return t }

  if (foto) {
    const k = Math.max(L / foto.width, A / foto.height)
    const w = foto.width * k, h = foto.height * k
    g.drawImage(foto, (L - w) * posicao, (A - h) * posicao, w, h)
    const cima = g.createLinearGradient(0, 0, 0, A * 0.28)
    cima.addColorStop(0, '#0009'); cima.addColorStop(1, '#0000')
    g.fillStyle = cima; g.fillRect(0, 0, L, A * 0.28)
    // Escuro o bastante para o texto branco valer também sobre foto clara.
    const de = formato === 'story' ? 0.32 : 0.12
    const baixo = g.createLinearGradient(0, A * de, 0, A)
    baixo.addColorStop(0, '#0000'); baixo.addColorStop(0.36, '#000000b3'); baixo.addColorStop(0.6, '#000000d9'); baixo.addColorStop(1, '#000000d9')
    g.fillStyle = baixo; g.fillRect(0, A * de, L, A)
  } else {
    const [claro, escuro] = FUNDO[d.cor]
    const luz = g.createLinearGradient(0, 0, L * 0.4, A)
    luz.addColorStop(0, claro); luz.addColorStop(1, escuro)
    g.fillStyle = luz; g.fillRect(0, 0, L, A)
    // Uma anilha gigante, cortada pela borda.
    const x = L * 0.86, y = A * 0.24
    for (const [r, cor] of [[470, '#ffffff14'], [395, '#0000001f'], [350, '#ffffff12'], [150, '#00000033'], [62, '#ffffff2e']] as const) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = cor; g.fill() }
  }

  g.textBaseline = 'alphabetic'
  // Nos stories, o app cobre o topo e o rodapé: tudo fica dentro desta faixa.
  const topo = formato === 'story' ? 230 : 84
  let y = A - (formato === 'story' ? 270 : 76)

  // De baixo para cima: exercícios, números, nome, título.
  for (const [nome, feito] of [...d.linhas].reverse()) {
    g.font = fonte(800, 38, 'normal'); g.fillStyle = '#fff'; g.textAlign = 'right'
    g.fillText(feito, L - M, y)
    cabe(nome, util - g.measureText(feito).width - 30, 600, 38, 'normal')
    g.fillStyle = '#ffffffe0'; g.textAlign = 'left'
    g.fillText(nome, M, y)
    y -= 58
  }
  if (d.linhas.length) { g.fillStyle = '#ffffff59'; g.fillRect(M, y + 2, util, 3); y -= 46 }
  if (d.numeros.length) {
    const col = util / d.numeros.length
    const px = Math.min(...d.numeros.map(([v]) => cabe(v, col - 26, 900, 104)))
    d.numeros.forEach(([v, n], i) => {
      g.textAlign = 'left'
      g.fillStyle = '#ffffffe0'; cabe(n, col - 22, 650, 32, 'normal'); g.fillText(n, M + col * i, y)
      g.fillStyle = '#fff'; g.font = fonte(900, px); g.fillText(v, M + col * i, y - 46)
    })
    y -= 46 + px + 34
  }
  if (d.recorde) {
    const px = cabe(d.recorde, util - 56, 800, 36, 'normal')
    const w = g.measureText(d.recorde).width + 56
    g.fillStyle = '#fff'; g.beginPath(); g.roundRect(M, y - 46, w, 68, 34); g.fill()
    g.fillStyle = ESCURO; g.fillText(d.recorde, M + 28, y - 12 + px * 0.36)
    y -= 92
  }
  g.fillStyle = '#fff'
  g.font = fonte(700, 40, 'normal'); g.fillText(d.data, M, y); y -= 56
  cabe(d.nome, util, 850, 62); g.fillText(d.nome, M, y); y -= 104

  // Título em faixas inclinadas, como adesivo.
  const palavras = d.titulo.toLocaleUpperCase('pt-BR').split(' ')
  let px = 124
  let linhas: string[] = []
  // Em três faixas, tenta uma letra menor para caber em duas.
  for (const t of [124, 104]) {
    px = t
    linhas = []
    g.font = fonte(900, px)
    for (const p of palavras) { const junto = linhas.length ? `${linhas[linhas.length - 1]} ${p}` : p; if (linhas.length && g.measureText(junto).width <= util - 60) linhas[linhas.length - 1] = junto; else linhas.push(p) }
    if (linhas.length < 3) break
  }
  g.save()
  g.translate(M, y)
  g.rotate(-0.045)
  linhas.reverse().forEach((t, i) => {
    const corpo = cabe(t, util - 60, 900, px), w = g.measureText(t).width + 52
    g.fillStyle = AMARELO; g.fillRect(-8, -i * 138 - 112, w, 134)
    g.fillStyle = ESCURO; g.fillText(t, 18, -i * 138 - (112 - corpo * 0.72) / 2 - 1)
  })
  g.restore()

  // Marca no alto, igual ao logo do app.
  g.save()
  g.translate(M, topo - 66)
  g.scale(0.5, 0.5)
  g.fillStyle = '#fff'; g.fill(new Path2D('M78 6h44l54 158h-42L100 58 66 164H24z')); g.fillRect(2, 104, 196, 13)
  g.fillStyle = '#ff4a43'; for (const x of [8, 177]) { g.beginPath(); g.roundRect(x, 78, 15, 65, 5); g.fill() }
  g.restore()
  g.fillStyle = '#fff'; g.font = fonte(900, 46); g.fillText('Awesome Shape', M + 122, topo)
}

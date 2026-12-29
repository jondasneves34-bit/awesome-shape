// Gera src/ui/silhueta.ts: o ícone da aba Exercícios, com a silhueta dos personagens 3D na pose do homem vitruviano.
import { readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'vite'

const L = 1600, ESC = L / 32 // tela de rascunho; o ícone tem 32 de lado
const CHAO = 30.9, RAIO = 14.9, ALTO = 24.6 // chão, círculo e altura do corpo no ícone
const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
const { readClip, Library } = await vite.ssrLoadModule('/src/player/asset.ts')
const { Skin } = await vite.ssrLoadModule('/src/player/skin.ts')
const { maoAberta } = await vite.ssrLoadModule('/src/player/malha.ts')
globalThis.fetch = async (u) => new Response(readFileSync(String(u)))
const lib = new Library('public/data')

/** Partes de cada pose, em fração do polichinelo: [quadro, o que aproveitar]. O corpo fica alinhado pelo quadril. */
const POSES = [[0, 'pernas'], [0.24, 'cima'], [0.36, 'cima'], [0.46, 'pernas']]

function pinta(tela, a, b, c) {
  const [x0, x1] = [Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))), Math.min(L - 1, Math.ceil(Math.max(a[0], b[0], c[0])))]
  const [y0, y1] = [Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))), Math.min(L - 1, Math.ceil(Math.max(a[1], b[1], c[1])))]
  const lado = (p, q, x, y) => (q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0])
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const [u, v, w] = [lado(a, b, x, y), lado(b, c, x, y), lado(c, a, x, y)]
    if ((u >= 0 && v >= 0 && w >= 0) || (u <= 0 && v <= 0 && w <= 0)) tela[y * L + x] = 1
  }
}
/** Suaviza a borda: média numa janela e corte no meio. `corte` maior afina, menor engrossa. */
function suaviza(t, r, corte = 0.5) {
  const passa = (o, dx, dy) => { const s = new Float32Array(L * L); for (let i = 0; i < L; i++) { let soma = 0; const at = (k) => (k < 0 || k >= L ? 0 : o[dx ? i * L + k : k * L + i]); for (let k = -r; k < L; k++) { soma += at(k + r) - at(k - r - 1); if (k >= 0) s[dx ? i * L + k : k * L + i] = soma / (2 * r + 1) } } return s }
  const m = passa(passa(t, 1, 0), 0, 1)
  return Uint8Array.from(m, (v) => (v > corte ? 1 : 0))
}
/** Contornos da mancha, andando pela borda dos pontos cheios. */
function contornos(t) {
  const em = (x, y) => (x < 0 || y < 0 || x >= L || y >= L ? 0 : t[y * L + x])
  const vai = new Map()
  const liga = (a, b) => vai.set(a, [...(vai.get(a) ?? []), b])
  const n = (x, y) => y * (L + 1) + x
  for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) if (em(x, y)) {
    if (!em(x, y - 1)) liga(n(x, y), n(x + 1, y))
    if (!em(x + 1, y)) liga(n(x + 1, y), n(x + 1, y + 1))
    if (!em(x, y + 1)) liga(n(x + 1, y + 1), n(x, y + 1))
    if (!em(x - 1, y)) liga(n(x, y + 1), n(x, y))
  }
  const saida = []
  while (vai.size) {
    const [ini] = vai.keys(); let k = ini; const c = []
    do { c.push([k % (L + 1), Math.floor(k / (L + 1))]); const p = vai.get(k); const s = p.pop(); if (!p.length) vai.delete(k); k = s } while (k !== ini)
    if (c.length > 60) saida.push(c)
  }
  return saida
}
function simplifica(p, tol) {
  if (p.length < 3) return p
  const [a, b] = [p[0], p[p.length - 1]], d = Math.hypot(b[0] - a[0], b[1] - a[1])
  let pior = 0, onde = 0
  p.forEach((q, i) => { const e = d < 1 ? Math.hypot(q[0] - a[0], q[1] - a[1]) : Math.abs((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0])) / d; if (e > pior) { pior = e; onde = i } })
  return pior <= tol ? [a, b] : [...simplifica(p.slice(0, onde + 1), tol).slice(0, -1), ...simplifica(p.slice(onde), tol)]
}
const num = (v) => String(+(v / ESC).toFixed(2)).replace(/^0\./, '.')
const caminho = (t, tol = 5) => contornos(t).map((c) => { const p = simplifica([...c, c[0]], tol).slice(0, -1); return p.length < 3 ? '' : 'M' + p.map(([x, y]) => `${num(x)} ${num(y)}`).join('L') + 'Z' }).join('')

const saida = {}
for (const sexo of ['male', 'female']) {
  const clip = await lib.clip('jumping-jack', sexo)
  const corpo = maoAberta(await lib.rig(clip.header.rig), await lib.rig(`body-overhead-${sexo}`))
  const skin = new Skin(clip, corpo)
  // Pontos presos ao braço: ficam de fora das poses em que só as pernas interessam.
  const vaos = corpo.array('spans', Uint8Array), ossos = corpo.array('bones', Uint8Array)
  const braco = new Uint8Array(vaos.length)
  for (let i = 0, c = 0; i < vaos.length; i++) for (let j = 0; j < vaos[i]; j++, c++) if (/^(upper|fore|grip)/.test(corpo.header.joints[ossos[c]])) braco[i] = 1
  skin.giro = -1.45
  const topo = () => { let y = -9; for (let i = 0; i < skin.points.length; i += 3) if (Math.abs(skin.points[i]) < 0.06) y = Math.max(y, skin.points[i + 1]); return y }
  skin.pose(0)
  const alto = topo(), k = (ALTO * ESC) / alto
  const tela = new Uint8Array(L * L)
  for (const [q, parte] of POSES) {
    skin.pose(Math.round(q * (skin.frames - 1)))
    const sobe = alto - topo(), P = skin.points, T = skin.triangles
    const em = (i) => [L / 2 + P[3 * i] * k, CHAO * ESC - (P[3 * i + 1] + sobe) * k]
    const corte = CHAO * ESC - alto * 0.5 * k
    for (let i = 0; i < T.length; i += 3) {
      const tri = [em(T[i]), em(T[i + 1]), em(T[i + 2])]
      const y = (tri[0][1] + tri[1][1] + tri[2][1]) / 3
      if (parte === 'cima' ? y < corte + 60 : y > corte - 60 && !braco[T[i]]) pinta(tela, ...tri)
    }
  }
  saida[sexo] = caminho(suaviza(tela, 5))
  console.log(sexo, saida[sexo].length, 'letras')
}
writeFileSync('src/ui/silhueta.ts', `// Gerado por scripts/vitruviano.mjs a partir dos personagens 3D. Não edite.\nimport type { Sexo } from '../lib/base'\n\n/** Silhueta no quadro de 32 por 32. O círculo e o quadrado ficam em ${'`'}Vitruviano.tsx${'`'}. */\nexport const SILHUETA: Record<Sexo, string> = {\n  male: '${saida.male}',\n  female: '${saida.female}',\n}\n`)
await vite.close()

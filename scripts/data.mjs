// Baixa as três bases em versões fixas, copia as mídias para public/ e gera src/data/exercicios.json.
// TTF_DIR aponta para um clone já existente do TalkToFit, para não baixar de novo.
import { execFileSync } from 'node:child_process'
import { mapa } from './mapa.mjs'
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const TTF = '61230a8e997d0199d31db7978fc77ba22f13c1dd'
const MOVEKIT = '8aeb7b5479b67faee28ef1588ce73bb1502b32ad'
const GIFS = '0c9e3dff57a292ee74679e2fb50c26df43b0d73a'

let ttf = process.env.TTF_DIR
if (!ttf) {
  ttf = join('.cache', 'ttf')
  if (!existsSync(join(ttf, 'data'))) {
    mkdirSync(ttf, { recursive: true })
    const git = (...a) => execFileSync('git', ['-C', ttf, ...a], { stdio: 'inherit' })
    git('init', '-q')
    git('fetch', '-q', '--depth', '1', 'https://github.com/cihataykas/talktofit-3d-exercises.git', TTF)
    git('checkout', '-q', 'FETCH_HEAD')
  }
}
for (const pasta of ['clips', 'equipment', 'rigs', 'skins']) {
  cpSync(join(ttf, 'data', pasta), join('public/data', pasta), { recursive: true })
}
cpSync(join(ttf, 'LICENSE'), 'public/data/LICENSE.txt')

const baixar = async (url) => {
  const r = await fetch(url)
  if (!r.ok) throw new Error(`${r.status} em ${url}`)
  return r
}
const mk = (f) => baixar(`https://raw.githubusercontent.com/movekit-dev/exercise-database/${MOVEKIT}/data/${f}`).then((r) => r.json())
const [{ exercises }, { exercises: pt }] = await Promise.all([mk('exercises.json'), mk('i18n/pt-BR.json')])

// Exercícios que não existem em 3D: GIFs CC0, só a versão sem anatomia.
const EXTRA_GIF = [
  ['wall-push', 'Flexão na parede', ['Chest', 1, 'Triceps', 0.8, 'Front Delts', 0.7], 'Push'],
  ['slow-pull', 'Barra fixa negativa', ['Lats', 1, 'Upper Back', 0.8, 'Biceps', 0.7], 'Pull', 'barrafixa'],
  ['step-jack', 'Polichinelo sem salto', ['Quads', 1, 'Calves', 0.6, 'Side Delts', 0.4], 'Cardio'],
  ['march', 'Marcha no lugar', ['Hip Flexors', 1, 'Quads', 0.6], 'Cardio'],
]
mkdirSync('public/gifs', { recursive: true })
for (const [id] of EXTRA_GIF) {
  const gif = await baixar(`https://raw.githubusercontent.com/RomashkaHEHE/workout-motion-gifs/${GIFS}/gifs/clean/${id}.gif`)
  writeFileSync(`public/gifs/${id}.gif`, Buffer.from(await gif.arrayBuffer()))
}

const EQUIP = {
  Bodyweight: null, Wall: null, Chair: null, Towel: null, Dowel: null, Pole: null, Slider: null, Backpack: null,
  'Stability Ball': 'bola', 'Medicine Ball': 'bola', Dumbbell: 'halter', Band: 'elastico', Bench: 'banco', Machine: 'maquina',
  'Pull-up Bar': 'barrafixa', 'Squat Rack': 'rack', Box: 'caixote', Barbell: 'barra', Landmine: 'barra', 'Weight Plate': 'barra',
  'Battle Ropes': 'maquina', 'Cable Machine': 'polia', 'Dip Bars': 'paralelas', Bicycle: 'maquina', Kettlebell: 'kettlebell',
  Sled: 'maquina', 'Suspension Straps': 'fita', 'Foam Roller': 'rolo', 'Wrist Roller': 'maquina',
}
const NIVEL = { beginner: 1, intermediate: 2, advanced: 3 }
// Sem par no MoveKit: [nome, equipamentos, nível, padrão, unilateral]
const SEM_PAR = {
  'step-up-with-knee-drive': ['Subida no caixote com elevação de joelho', ['caixote'], 1, 'Lunge', 1],
  'single-leg-barbell-squat-low-box': ['Agachamento unilateral no caixote baixo com barra', ['barra', 'rack', 'caixote'], 3, 'Squat', 1],
  'single-leg-dumbbell-romanian-deadlift-deficit': ['Levantamento terra romeno unilateral em déficit com halteres', ['halter', 'caixote'], 3, 'Hinge', 1],
  'b-stance-back-extension': ['Extensão lombar com apoio assimétrico', ['maquina'], 2, 'Hinge', 1],
  'ez-bar-curl': ['Rosca direta com barra W', ['barra'], 1, 'Isolation', 0],
  'dumbbell-incline-row-elbows-in': ['Remada no banco inclinado com cotovelos fechados', ['halter', 'banco'], 1, 'Pull', 0],
  'standing-high-to-low-cable-chop': ['Rotação de tronco na polia, de cima para baixo', ['polia'], 1, 'Rotation', 1],
  'upright-stationary-bike': ['Bicicleta ergométrica vertical', ['maquina'], 1, 'Cardio', 0],
  'sled-push-pull': ['Empurrar e puxar o trenó', ['maquina'], 2, 'Cardio', 0],
}
const norm = (s) => s.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean).map((x) => x.replace(/s$/, '')).sort().join(' ')
const porSlug = new Map(exercises.map((e) => [e.slug, e]))
const porNome = new Map()
for (const e of exercises) for (const n of [e.name, ...(e.aliases ?? [])]) if (!porNome.has(norm(n))) porNome.set(norm(n), e)

const saida = JSON.parse(readFileSync(join(ttf, 'data/catalog.json'), 'utf8')).map((c) => {
  const base = { id: c.id, en: c.name, m: c.muscles.map((m) => [m.name, m.share]), e: c.mistakes.map((x) => [x.id, x.label, x.region]), q: c.frames, set: c.set }
  const s = SEM_PAR[c.id]
  if (s) return { ...base, n: s[0], eq: s[1], nv: s[2], p: s[3], u: s[4] }
  const k = porSlug.get(c.id) ?? porNome.get(norm(c.name))
  if (!k) throw new Error(`Sem metadados para ${c.id}: acrescente em SEM_PAR`)
  const t = pt[k.slug]
  return {
    ...base, n: t?.name ?? c.name, d: t?.description, a: t?.aliases?.slice(0, 3),
    eq: [...new Set(k.equipment.map((x) => {
      if (!(x in EQUIP)) throw new Error(`Equipamento novo: ${x}`)
      return EQUIP[x]
    }).filter(Boolean))],
    nv: NIVEL[k.difficulty], p: k.movementPattern[0], u: k.isUnilateral ? 1 : 0,
  }
})
for (const [id, n, m, p, eq] of EXTRA_GIF) {
  saida.push({ id, n, en: n, gif: 1, m: Array.from({ length: m.length / 2 }, (_, i) => [m[2 * i], m[2 * i + 1]]), e: [], q: 0, set: 'gif', eq: eq ? [eq] : [], nv: 1, p, u: 0 })
}
writeFileSync('src/data/exercicios.json', JSON.stringify(saida))
mapa(saida)
console.log(`${saida.length} exercícios`)

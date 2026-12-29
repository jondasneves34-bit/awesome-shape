// Gera public/perfis: os visuais de perfil, com os personagens 3D do app. Precisa do app no ar: npm run dev -- --port 4199
import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium as pw } from '@playwright/test'
import { chromium } from './navegador.mjs'
/** Exercício, ponto do movimento, altura do centro e quanto cabe na foto. A ordem é o número do visual: 0 a 5 o corpo masculino, 6 a 11 o feminino. */
const POSES = [['squat-to-calf-raise', 0, 1.52, 0.72], ['barbell-squat', 0, 1.45, 0.95], ['dumbbell-hammer-curl', 0.5, 1.4, 0.95], ['pull-ups', 0.5, 2.22, 1.0], ['barbell-overhead-press', 0.5, 1.65, 1.25], ['kettlebell-swing', 0.5, 1.4, 1.05]]
const b = await pw.launch({ executablePath: chromium() })
const p = await b.newPage()
await p.goto('http://localhost:4199/')
await p.waitForTimeout(2500)
const fotos = await p.evaluate(async (poses) => {
  document.body.innerHTML = '<canvas id="c" style="width:192px;height:192px"></canvas>'
  const { ExercisePlayer } = await import('/src/player/index.ts')
  const c = document.getElementById('c'), pl = new ExercisePlayer(c, { data: '/data', background: null })
  pl.renderer.setPixelRatio(1)
  pl.renderer.setSize(192, 192, false)
  const saida = []
  for (const sexo of ['male', 'female']) for (const [id, q, y, h] of poses) {
    await pl.load(id, sexo, [])
    pl.pause()
    pl.controls.autoRotate = false
    pl.move = null
    pl.seek(Math.round(q * (pl.frames - 1)))
    const k = sexo === 'female' ? 0.94 : 1
    pl.look(pl.view({ center: [0, y * k, 0.05], from: [0.35, 0.06, 1], height: h * k, width: h * k }))
    pl.renderer.render(pl.scene, pl.camera)
    saida.push(c.toDataURL('image/webp', 0.86).split(',')[1])
  }
  return saida
}, POSES)
await b.close()
mkdirSync('public/perfis', { recursive: true })
fotos.forEach((f, i) => writeFileSync(`public/perfis/${i}.webp`, Buffer.from(f, 'base64')))
console.log(fotos.length, 'visuais,', Math.round(fotos.reduce((t, f) => t + f.length * 0.75, 0) / 1024), 'KB')

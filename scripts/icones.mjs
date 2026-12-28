// Gera os PNGs de public/icones a partir de icone.svg.
import { readFileSync } from 'node:fs'
import { chromium as pw } from '@playwright/test'
import { chromium } from './navegador.mjs'
const svg = readFileSync('public/icones/icone.svg', 'utf8').replace('<svg', '<svg width="100%" height="100%" style="display:block"')
const b = await pw.launch({ executablePath: chromium() })
// Máscara e iPhone recortam os cantos por conta própria: o fundo vai até a borda.
for (const [nome, lado, escala, cheio] of [['192', 192, 1], ['512', 512, 1], ['512-mascara', 512, 0.82, 1], ['apple', 180, 1, 1]]) {
  const p = await b.newPage({ viewport: { width: lado, height: lado } })
  await p.setContent(`<body style="margin:0;overflow:hidden;background:${cheio ? '#c9252b' : 'transparent'}"><div style="width:100vw;height:100vh;transform:scale(${escala})">${svg}</div>`)
  await p.screenshot({ path: `public/icones/${nome}.png`, omitBackground: true })
}
await b.close()

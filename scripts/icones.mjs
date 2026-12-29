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
// Selo do Android na barra de status: só a silhueta, em branco. O sistema ignora as cores.
const s = await b.newPage({ viewport: { width: 96, height: 96 } })
await s.setContent('<body style="margin:0"><svg width="96" height="96" viewBox="0 0 200 200" style="display:block"><g transform="translate(0 14)" fill="#fff"><path d="M78 6h44l54 158h-42L100 58 66 164H24z"/><rect x="2" y="102" width="196" height="15" rx="3"/><rect x="2" y="74" width="24" height="73" rx="5"/><rect x="174" y="74" width="24" height="73" rx="5"/></g></svg>')
await s.screenshot({ path: 'public/icones/selo.png', omitBackground: true })
await b.close()

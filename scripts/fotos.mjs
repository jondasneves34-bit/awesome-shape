// Fotos da vitrine de instalação (public/telas). Com uma pasta como argumento, salva também as outras telas nela.
// Precisa do app no ar: npm run preview
import { chromium as pw } from '@playwright/test'
import { chromium } from './navegador.mjs'
const pasta = process.argv[2]
const url = 'http://localhost:4173/'
const b = await pw.launch({ executablePath: chromium(), args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'pt-BR', reducedMotion: 'reduce' })
const p = await ctx.newPage()
p.setDefaultTimeout(8000)
p.on('pageerror', (e) => console.log('ERRO', e.message))
const toca = (t) => p.getByRole('button', { name: t, exact: true }).click()
const corpo = async () => { await p.waitForSelector('.corpo[data-fase=pronto]', { timeout: 20000 }); await p.waitForTimeout(900) }
const vai = async (r) => { await p.goto(`${url}#${r}`); await p.waitForTimeout(400) }
const foto = (arq, o = {}) => p.screenshot({ path: arq, ...o })
const dia = (n) => { const d = new Date(); d.setHours(12); d.setDate(d.getDate() - n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }

await p.goto(url)
await p.getByText('Tenho 18 anos').click(); await toca('Montar meu treino')
for (let i = 0; i < 4; i++) { if (i === 2) await p.getByRole('radio', { name: /Já tenho base/ }).click(); await toca('Continuar') }
for (const b of await p.locator('.semana button').all()) if ((await b.getAttribute('aria-pressed')) === 'false') { await b.click(); break }
await toca('Continuar'); await toca('Continuar'); await p.getByRole('button', { name: /^Academia/ }).click(); await toca('Continuar'); await toca('Continuar')
await p.getByText('Nenhum destes').click(); await toca('Continuar'); await toca('Continuar'); await toca('Começar')
const cores = ['vermelha', 'azul', 'amarela', 'branca', 'vermelha', 'azul', 'amarela', 'verde', 'branca', 'vermelha', 'azul']
await p.evaluate(([dias, cores]) => {
  const e = JSON.parse(localStorage.getItem('awesome-shape'))
  e.log = dias.map((d, i) => ({ d, tipo: cores[i] === 'branca' ? 'mobilidade' : 'treino', nome: 'Treino', cor: cores[i], min: 42, ex: cores[i] === 'branca' ? [] : [{ id: 'barbell-bench-press', s: [[8, 40 + i * 2.5], [8, 40 + i * 2.5]] }, { id: 'lat-pulldown', s: [[10, 45 + i]] }].slice(0, 1) }))
  e.recorde = 11; e.presilhas = 1
  localStorage.setItem('awesome-shape', JSON.stringify(e))
}, [cores.map((_, i) => dia(11 - i)), cores])
await vai('/'); await p.reload(); await p.waitForTimeout(700)
await foto('public/telas/casa.png')
await vai('/plano/0'); await toca('Começar este treino'); await toca('Pular'); await corpo()
await foto('public/telas/treino.png')
if (pasta) {
  await toca('Está doendo'); await foto(`${pasta}/1-dor.png`); await p.getByLabel('Fechar').locator('visible=true').click()
  await toca('Concluir série'); await toca('Já descansei'); await toca('Sair'); await foto(`${pasta}/2-sair.png`); await toca('Encerrar e contar o dia'); await p.waitForTimeout(500); await foto(`${pasta}/3-final.png`); await toca('Pronto')
  await vai('/estatistica'); await foto(`${pasta}/4-estatistica.png`); await vai('/plano/0'); await foto(`${pasta}/5-dia.png`)
  await vai('/plano'); await foto(`${pasta}/6-plano.png`)
  await vai('/ajustes'); await foto(`${pasta}/7-ajustes.png`); await vai('/ex/barbell-squat'); await corpo(); await foto(`${pasta}/8-agacho.png`)
  await vai('/ex/wall-push'); await p.waitForTimeout(500); await foto(`${pasta}/9-gif.png`)
}
await b.close()

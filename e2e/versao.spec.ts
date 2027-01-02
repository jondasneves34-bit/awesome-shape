import { expect, test, type Page } from '@playwright/test'
import { createServer, type Server } from 'node:http'
import { existsSync, readFileSync } from 'node:fs'
import { extname } from 'node:path'
import type { AddressInfo } from 'node:net'

// Service worker de verdade, em um servidor próprio: cada teste publica uma versão nova sem mexer nos outros.
const TIPO: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' }
let servidor: Server
let base = ''
let versao = 1
/** Segura a instalação da versão nova, como em uma internet lenta. */
let segura: Promise<void> | null = null

test.beforeEach(async ({ browserName }) => {
  test.skip(browserName === 'webkit', 'O WebKit do Playwright não roda service worker como o iPhone')
  versao = 1
  segura = null
  servidor = createServer(async (q, r) => {
    const u = decodeURIComponent(new URL(q.url!, 'http://x').pathname)
    const f = `dist${u === '/' ? '/index.html' : u}`
    if (u.startsWith('/data/') || !existsSync(f)) return void r.writeHead(404).end()
    if (u === '/manifest.webmanifest' && versao > 1) await segura
    const corpo = readFileSync(f)
    r.writeHead(200, { 'content-type': TIPO[extname(f)] ?? 'application/octet-stream', 'cache-control': 'no-store' })
    r.end(u === '/sw.js' ? corpo.toString().replace(/awesome-app-\w+/, `awesome-app-v${versao}`) : corpo)
  })
  await new Promise<void>((ok) => servidor.listen(0, 'localhost', ok))
  base = `http://localhost:${(servidor.address() as AddressInfo).port}/`
})
test.afterEach(async () => { if (servidor?.listening) await new Promise((ok) => { servidor.close(ok); servidor.closeAllConnections() }) })

async function abrir(p: Page, rota: string) {
  const perfil = { objetivo: 'musculo', modo: 'musculacao', nivel: 2, flexoes: 12, barras: 3, dias: [0, 1, 2, 3, 4, 5, 6], minutos: 60, equip: ['halter', 'barra', 'banco'], dores: [], restrito: false, sexo: 'male', hora: '18:00' }
  const e = { v: 1, perfil, plano: [{ nome: 'Empurrar', cor: 'vermelha', itens: [{ ex: 'push-up', s: 2, lo: 8, hi: 12, r: 60, rir: 2 }] }], prox: 0, meus: [], cargas: {}, log: [], seguros: [], presilhas: 0, recorde: 0, voltas: 0, aulas: [], ativa: null, vista: 'um' }
  await p.goto(base)
  await p.evaluate((y) => localStorage.setItem('awesome-shape', JSON.stringify(y)), e)
  await p.evaluate(() => navigator.serviceWorker.ready)
  await p.goto(`${base}#${rota}`)
  await p.reload()
  await expect.poll(() => p.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)
  await p.evaluate(() => { (window as unknown as { mesma: boolean }).mesma = true })
}
const voltar = (p: Page) => p.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')) })
const mesma = (p: Page) => p.evaluate(() => (window as unknown as { mesma?: boolean }).mesma === true).catch(() => true)
const caches_ = (p: Page) => p.evaluate(async () => (await caches.keys()).filter((n) => n.startsWith('awesome-app-')).sort())
const esperando = (p: Page) => p.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())?.waiting)
/** A versão nova está pronta, a tela é a mesma e os arquivos da antiga continuam lá. */
async function intacta(p: Page) {
  await expect.poll(() => esperando(p)).toBe(true)
  await p.waitForTimeout(500)
  expect(await mesma(p)).toBe(true)
  expect(await caches_(p)).toEqual(['awesome-app-v1', 'awesome-app-v2'])
}
async function trocou(p: Page) {
  await expect.poll(() => mesma(p)).toBe(false)
  await expect.poll(() => caches_(p).catch(() => [])).toEqual(['awesome-app-v2'])
}

test('versão nova: em uma aba principal, troca ao voltar para o app', async ({ page }) => {
  await abrir(page, '/plano')
  versao = 2
  await voltar(page)
  await trocou(page)
})

test('versão nova: treino começado durante o download mantém os arquivos', async ({ page }) => {
  await abrir(page, '/plano/0')
  versao = 2
  let solta = () => {}
  segura = new Promise((ok) => { solta = ok })
  await voltar(page)
  await expect.poll(() => page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())?.installing)).toBe(true)
  await page.getByRole('button', { name: 'Começar este treino', exact: true }).click()
  await page.getByRole('button', { name: 'Pular', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Concluir série', exact: true })).toBeVisible()
  solta()
  await intacta(page)
  await voltar(page)
  await intacta(page)
})

test('versão nova: não perde o texto da ficha e troca ao sair para uma aba', async ({ page }) => {
  await abrir(page, '/importar')
  await page.locator('main textarea').first().fill('Supino reto 4x10')
  await page.evaluate(() => (document.activeElement as HTMLElement).blur())
  versao = 2
  await voltar(page)
  await intacta(page)
  await expect(page.locator('main textarea').first()).toHaveValue('Supino reto 4x10')
  await page.evaluate(() => { location.hash = '/plano' })
  await trocou(page)
})

test('versão nova: espera a pessoa largar o campo', async ({ page }) => {
  await abrir(page, '/exercicios')
  await page.locator('main input').first().focus()
  versao = 2
  await voltar(page)
  await intacta(page)
  await page.evaluate(() => (document.activeElement as HTMLElement).blur())
  await trocou(page)
})

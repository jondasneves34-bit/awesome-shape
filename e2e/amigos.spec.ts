import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

// Com o service worker ativo, o Playwright não enxerga todos os pedidos.
test.use({ serviceWorkers: 'block' })

const EU = '00000000-0000-4000-8000-000000000001'
const BIA = '00000000-0000-4000-8000-000000000002'
const CAIO = '00000000-0000-4000-8000-000000000003'
const hoje = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })
const pessoa = (id: string, apelido: string, codigo: string, sequencia = 0) => ({ id, apelido, codigo, sequencia, recorde: sequencia, vale_ate: '2099-01-01', treinou_em: hoje })
const PERFIL = { modo: 'forca', objetivo: 'massa', nivel: 2, dias: [1, 3, 5], minutos: 45, equip: ['barbell'], dores: ['punho'], sexo: 'male', hora: '18:00', restrito: false }
const TREINO = { nome: 'Peito da Bia', cor: 'vermelha', itens: [{ ex: 'push-up', s: 3, lo: 8, hi: 12, r: 90, rir: 2 }] }

/** Servidor de mentira, só com o que o app usa. As regras de acesso são testadas no banco de verdade. */
async function servidor(p: Page) {
  const b = { perfis: [] as ReturnType<typeof pessoa>[], amizades: [] as { de: string; para: string; aceita: boolean; criada_em: string }[], treinos: [] as object[], recebidos: [] as unknown[], fora: false }
  await p.route(/supabase\.co\//, async (r) => {
    if (b.fora) return r.abort()
    const q = r.request()
    const cab = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }
    const json = (x: unknown, status = 200) => r.fulfill({ status, headers: cab, contentType: 'application/json', body: JSON.stringify(x) })
    if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cab })
    const rota = new URL(q.url()).pathname
    const corpo = q.postDataJSON()
    if (rota.endsWith('/signup')) return json({ access_token: `x.${Buffer.from(JSON.stringify({ sub: EU, exp: 4e9 })).toString('base64url')}.x`, token_type: 'bearer', expires_in: 3600, refresh_token: 'r', user: { id: EU, aud: 'authenticated', is_anonymous: true, app_metadata: {}, user_metadata: {}, created_at: hoje } })
    if (rota.endsWith('/logout')) return r.fulfill({ status: 204, headers: cab })
    if (rota.endsWith('/rpc/pedir_amizade')) {
      const outro = corpo.codigo_amigo.replace(/\W/g, '').toUpperCase()
      if (outro !== 'CAIOCAIOCA') return json({ code: 'P0001', message: 'codigo_errado' }, 400)
      b.amizades.push({ de: EU, para: CAIO, aceita: false, criada_em: new Date().toISOString() })
      return json('pedido')
    }
    if (rota.endsWith('/rpc/enviar_treino')) { b.recebidos.push(corpo); return r.fulfill({ status: 204, headers: cab }) }
    if (rota.endsWith('/rpc/apagar_conta')) { b.perfis = []; b.amizades = []; return r.fulfill({ status: 204, headers: cab }) }
    const tabela = rota.split('/').pop() as 'perfis' | 'amizades' | 'treinos'
    if (q.method() === 'GET') return json(b[tabela])
    if (q.method() === 'POST') { b.perfis.push(pessoa(EU, corpo.apelido, 'ABCDEFGHJK')); return r.fulfill({ status: 201, headers: cab }) }
    if (q.method() === 'PATCH') { if (tabela === 'perfis') Object.assign(b.perfis.find((x) => x.id === EU)!, corpo); else b.amizades.forEach((a) => { if (a.para === EU) a.aceita = true }) }
    if (q.method() === 'DELETE') { if (tabela === 'treinos') b.treinos = []; else b.amizades = b.amizades.filter((a) => !q.url().includes(a.de === EU ? a.para : a.de)) }
    return r.fulfill({ status: 204, headers: cab })
  })
  return b
}
async function abrir(p: Page) {
  await p.goto('./')
  await p.evaluate((perfil) => localStorage.setItem('awesome-shape', JSON.stringify({ v: 1, perfil, plano: [], prox: 0, meus: [{ nome: 'Meu peito', cor: 'azul', itens: [{ ex: 'push-up', s: 3, lo: 8, hi: 12, r: 90, rir: 2 }] }], cargas: {}, log: [], seguros: [], presilhas: 0, recorde: 0, voltas: 0, aulas: [], ativa: null, agenda: {}, pesos: [], meta: null, desafios: null, tema: 'auto' })), PERFIL)
  await p.goto('./#/amigos')
  await p.reload()
}
const bt = (p: Page, n: string) => p.getByRole('button', { name: n, exact: true })
async function criar(p: Page) {
  await p.getByLabel('Apelido').fill('  Ana ')
  await bt(p, 'Criar perfil').click()
  await expect(p.getByText('ABCDE-FGHJK')).toBeVisible()
}

test('amigos: cria conta, aceita pedido, guarda treino recebido e apaga a conta', async ({ page }) => {
  const b = await servidor(page)
  await abrir(page)
  // Quem não criou conta não fala com o servidor.
  expect(await page.evaluate(() => localStorage.getItem('awesome-shape-conta'))).toBeNull()
  await criar(page)
  expect(b.perfis[0].apelido).toBe('Ana')

  b.perfis.push(pessoa(BIA, 'Bia', 'BIABIABIAB', 30))
  b.amizades.push({ de: BIA, para: EU, aceita: false, criada_em: new Date().toISOString() })
  b.treinos.push({ id: 't1', de: BIA, para: EU, ...TREINO })
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Bia quer treinar com você' })).toBeVisible()
  await bt(page, 'Aceitar').click()
  await expect(page.getByRole('button', { name: /Bia.*30 dias seguidos, treinou hoje/ })).toBeVisible()

  await expect(page.getByText(/Pode incomodar onde você sente dor/)).toBeVisible()
  await bt(page, 'Salvar').click()
  await expect(page.getByRole('status')).toContainText('Peito da Bia')
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('awesome-shape')!).meus.map((d: { nome: string }) => d.nome))).toEqual(['Meu peito', 'Peito da Bia'])

  await page.getByRole('button', { name: /Bia/ }).click()
  await expect(page.getByRole('dialog').locator('.emblemas .tem')).toHaveCount(1)
  await page.getByRole('dialog').getByRole('button', { name: 'Fechar' }).click()

  page.on('dialog', (d) => void d.accept())
  await bt(page, 'Minha conta de amigos').click()
  await bt(page, 'Apagar conta de amigos').click()
  await expect(bt(page, 'Criar perfil')).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('awesome-shape-conta'))).toBeNull()
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('awesome-shape')!).meus.length)).toBe(2)
})

test('amigos: código errado, pedido, cancelar, envio de treino e falta de internet', async ({ page }) => {
  const b = await servidor(page)
  await abrir(page)
  await criar(page)
  await page.getByLabel('Código do amigo').fill('zzz')
  await bt(page, 'Enviar pedido').click()
  await expect(page.getByRole('status')).toContainText('Nenhuma conta tem este código')
  await page.getByLabel('Código do amigo').fill('caioc-aioca')
  await bt(page, 'Enviar pedido').click()
  await expect(page.getByRole('status')).toContainText('Falta a pessoa aceitar')
  await bt(page, 'Cancelar').click()
  await expect(bt(page, 'Cancelar')).toBeHidden()

  b.perfis.push(pessoa(BIA, 'Bia', 'BIABIABIAB', 3))
  b.amizades.push({ de: EU, para: BIA, aceita: true, criada_em: new Date().toISOString() })
  await page.goto('./#/meus/0')
  await bt(page, 'Enviar a um amigo').click()
  await bt(page, 'Bia').click()
  await expect(page.getByRole('status')).toContainText('Enviado para Bia')
  expect(b.recebidos).toEqual([{ amigo: BIA, nome: 'Meu peito', cor: 'azul', itens: [{ ex: 'push-up', s: 3, lo: 8, hi: 12, r: 90, rir: 2 }] }])

  b.fora = true
  await page.goto('./#/amigos')
  await page.reload()
  await expect(page.getByRole('status')).toContainText('Confira a internet', { timeout: 20000 })
  b.fora = false
  await bt(page, 'Tentar de novo').click()
  await expect(page.getByRole('button', { name: /Bia/ })).toBeVisible()
})

test('amigos: sem corte lateral e acessível, no claro e no escuro', async ({ page }) => {
  const b = await servidor(page)
  await abrir(page)
  const confere = async () => {
    for (const tema of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme: tema, reducedMotion: 'reduce' })
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
      expect(await page.evaluate(() => [...document.querySelectorAll('main section')].flatMap((s) => [...s.querySelectorAll('*')].filter((x) => x.getBoundingClientRect().right > s.getBoundingClientRect().right).map((x) => x.outerHTML)))).toEqual([])
      expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0].html}`)).toEqual([])
      expect(await page.evaluate(() => [...document.querySelectorAll('main button, main a')].filter((x) => x.getBoundingClientRect().height < 44 && x.getClientRects().length).map((x) => x.textContent))).toEqual([])
    }
  }
  await expect(bt(page, 'Criar perfil')).toBeVisible()
  await confere()
  await criar(page)
  b.perfis.push(pessoa(BIA, 'Wwwwwwwwwwwwwwwwwwwwwwww', 'BIABIABIAB', 365), pessoa(CAIO, 'Caio', 'CAIOCAIOCA', 1))
  b.amizades.push({ de: BIA, para: EU, aceita: true, criada_em: hoje }, { de: CAIO, para: EU, aceita: false, criada_em: hoje }, { de: EU, para: 'x', aceita: false, criada_em: hoje })
  b.treinos.push({ id: 't1', de: BIA, para: EU, ...TREINO })
  await page.reload()
  await expect(bt(page, 'Aceitar')).toBeVisible()
  await confere()
  if (process.env.FOTOS) for (const tema of ['light', 'dark'] as const) { await page.emulateMedia({ colorScheme: tema }); await page.screenshot({ path: `${process.env.FOTOS}/amigos-${tema}.png`, fullPage: true }) }
})

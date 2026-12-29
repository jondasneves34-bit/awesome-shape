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

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type E = any
/** Servidor de mentira, só com o que o app usa. As regras de acesso são testadas no banco de verdade. */
async function servidor(p: Page) {
  const b = { perfis: [] as ReturnType<typeof pessoa>[], amizades: [] as { de: string; para: string; aceita: boolean; criada_em: string }[], treinos: [] as object[], numeros: [] as { id: string; dados: object }[], grupos: [] as E[], pedidosDeGrupo: [] as [string, E][], semPlacar: false, recebidos: [] as unknown[], fora: false }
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
    if (/numeros$|_grupos?$/.test(rota) && b.semPlacar) return json({ code: rota.includes('rpc') ? 'PGRST202' : 'PGRST205', message: 'not found' }, 404)
    if (rota.endsWith('/rpc/meus_grupos')) return json(b.grupos)
    if (/_grupo$/.test(rota)) {
      const nome = rota.split('/').pop()!
      b.pedidosDeGrupo.push([nome, corpo])
      if (nome === 'criar_grupo') b.grupos.push({ id: 'g1', nome: corpo.nome, aceito: true, convidado_por: null, total: 1, pendentes: corpo.amigos.length, membros: [{ ...b.perfis[0], numeros: null }] })
      if (nome === 'responder_grupo') { if (corpo.aceita) b.grupos.find((g) => g.id === corpo.grupo).aceito = true; else b.grupos = b.grupos.filter((g) => g.id !== corpo.grupo) }
      return json('g1')
    }
    if (rota.endsWith('/numeros')) {
      if (q.method() === 'GET') return json(b.numeros)
      b.numeros = b.numeros.filter((x) => x.id !== EU)
      if (q.method() === 'POST') b.numeros.push(corpo)
      return r.fulfill({ status: 201, headers: cab })
    }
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

const segunda = () => { const d = new Date(`${hoje}T12:00Z`); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d.toISOString().slice(0, 10) }
const numeros = (kg: number, extra = {}) => { const p = { dias: 1, kg, reps: 20, min: 50, rec: 1 }; return { semana: { de: segunda(), ...p }, mes: { de: hoje.slice(0, 7), ...p }, marcas: [['push-up', 30, 0]], ultimo: { d: hoje, nome: 'Peito forte', min: 50, kg, ex: [['push-up', 30, 0]] }, ...extra } }
async function comTurma(page: Page) {
  const b = await servidor(page)
  await abrir(page)
  await criar(page)
  b.perfis.push(pessoa(BIA, 'Bia', 'BIABIABIAB', 3), pessoa(CAIO, 'Caio', 'CAIOCAIOCA', 9))
  b.amizades.push({ de: BIA, para: EU, aceita: true, criada_em: hoje }, { de: EU, para: CAIO, aceita: true, criada_em: hoje })
  await page.evaluate((d) => { const e = JSON.parse(localStorage.getItem('awesome-shape')!); e.log = [{ d, tipo: 'treino', nome: 'Peito', cor: 'vermelha', min: 30, ex: [{ id: 'push-up', s: [[12, 0]] }, { id: 'barbell-bench-press', s: [[10, 60]] }] }]; e.pesos = [{ d, kg: 83.7 }]; localStorage.setItem('awesome-shape', JSON.stringify(e)) }, hoje)
  await page.reload()
  await expect(page.getByRole('button', { name: /^Bia/ })).toBeVisible()
  return b
}

test('comparar: só sai do celular com a permissão, lado a lado com o amigo, e desligar apaga', async ({ page }) => {
  const b = await comTurma(page)
  expect(b.numeros).toEqual([])
  await page.getByRole('button', { name: /^Bia/ }).click()
  await expect(page.getByRole('dialog').getByText(/^Ligue Comparar números/)).toBeVisible()
  await bt(page, 'Fechar').click()
  b.numeros.push({ id: BIA, dados: numeros(500) })
  await bt(page, 'Ligado').click()
  await expect(page.getByRole('status')).toContainText('Comparação ligada')
  const meu = b.numeros.find((x) => x.id === EU)!
  expect(meu.dados).toMatchObject({ semana: { kg: 600, reps: 22, min: 30, dias: 1 }, ultimo: { nome: 'Peito' } })
  expect(JSON.stringify(meu)).not.toContain('83.7')

  await page.getByRole('button', { name: /^Bia/ }).click()
  const f = page.getByRole('dialog')
  await expect(f.getByRole('row', { name: '600 kg Carga total 500 kg' })).toBeVisible()
  await expect(f.getByRole('row', { name: '12 rep. Flexão de braço 30 rep.' })).toBeVisible()
  await expect(f.getByText(/^Peito forte, /)).toBeVisible()
  await bt(page, 'Fechar').click()
  await page.getByRole('button', { name: /^Caio/ }).click()
  await expect(f.getByText('Caio ainda não ligou a comparação de números.')).toBeVisible()
  await bt(page, 'Fechar').click()
  await bt(page, 'Desligado').click()
  await expect(page.getByRole('status')).toContainText('saíram do servidor')
  expect(b.numeros.map((x) => x.id)).toEqual([BIA])
})

test('placar em grupo: cria com três, aceita convite, ordena e sai', async ({ page }) => {
  const b = await comTurma(page)
  page.on('dialog', (d) => void d.accept())
  await bt(page, 'Criar um grupo').click()
  await page.getByLabel('Nome do grupo').fill('Trio')
  await page.getByLabel('Bia').check()
  await expect(bt(page, 'Criar grupo')).toBeDisabled()
  await page.getByLabel('Caio').check()
  await bt(page, 'Criar grupo').click()
  await expect(page.getByText('2 convites sem resposta.')).toBeVisible()
  expect(b.pedidosDeGrupo[0]).toEqual(['criar_grupo', { nome: 'Trio', amigos: [BIA, CAIO] }])

  await bt(page, 'Ligado').click()
  await expect(page.getByRole('status')).toContainText('Comparação ligada')
  Object.assign(b.grupos[0], { pendentes: 0, total: 3, membros: b.perfis.map((p) => ({ ...p, numeros: p.id === BIA ? numeros(900) : null })) })
  b.grupos.push({ id: 'g2', nome: 'Turma da manhã', aceito: false, convidado_por: 'Bia', total: 4, pendentes: 0, membros: [] })
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Convite: Turma da manhã' })).toBeVisible()
  await bt(page, 'Recusar').click()
  await expect(page.getByRole('heading', { name: /^Convite/ })).toBeHidden()
  await page.getByLabel('Comparar', { exact: true }).selectOption('kg')
  const lugares = page.locator('.placar-grupo li')
  await expect(lugares).toHaveText([/1º.*Bia.*900 kg/, /2º.*Ana \(você\).*600 kg/, /–.*Caio.*não compara/])
  await page.getByLabel('Comparar', { exact: true }).selectOption('seguidos')
  await expect(lugares.first()).toHaveText(/1º.*Caio.*9 dias/)
  for (const tema of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: tema, reducedMotion: 'reduce' })
    expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0].html}`)).toEqual([])
    if (process.env.FOTOS) await page.screenshot({ path: `${process.env.FOTOS}/placar-${tema}.png`, fullPage: true })
  }
  await page.setViewportSize({ width: 320, height: 700 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  await bt(page, 'Sair do grupo').click()
  await expect(page.getByRole('heading', { name: 'Trio' })).toBeHidden()
})

test('servidor ainda sem o placar: amigos continuam funcionando', async ({ page }) => {
  const b = await servidor(page)
  b.semPlacar = true
  await abrir(page)
  await criar(page)
  await expect(page.getByRole('heading', { name: 'Seus amigos' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Comparar números' })).toBeHidden()
})

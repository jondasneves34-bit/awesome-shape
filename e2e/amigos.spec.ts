import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

// Com o service worker ativo, o Playwright não enxerga todos os pedidos.
test.use({ serviceWorkers: 'block' })

const EU = '00000000-0000-4000-8000-000000000001'
const BIA = '00000000-0000-4000-8000-000000000002'
const CAIO = '00000000-0000-4000-8000-000000000003'
const hoje = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })
const pessoa = (id: string, apelido: string, codigo: string, sequencia = 0) => ({ id, apelido, codigo, sequencia, recorde: sequencia, vale_ate: '2099-01-01', treinou_em: hoje, usuario: apelido.toLowerCase().slice(0, 20) as string | null, visual: 1 as number | null, foto: null as string | null, na_busca: true })
const PERFIL = { modo: 'musculacao', objetivo: 'musculo', nivel: 2, flexoes: 12, barras: 3, dias: [1, 3, 5], minutos: 45, equip: ['barra'], dores: ['punho'], sexo: 'male', hora: '18:00', restrito: false }
const TREINO = { nome: 'Peito da Bia', cor: 'vermelha', itens: [{ ex: 'push-up', s: 3, lo: 8, hi: 12, r: 90, rir: 2 }] }

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type E = any
/** Servidor de mentira, só com o que o app usa. As regras de acesso são testadas no banco de verdade. */
type Servidor = Awaited<ReturnType<typeof servidor>>
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function servidor(p: Page, mesmo?: any) {
  const b = mesmo ?? { copia: null as { dados: string | null; versao: number } | null, agenda: [] as E[], aparelhos: [] as E[], /** Quem está na busca. */ gente: [pessoa(CAIO, 'Caio', 'CAIOCAIOCA', 9)], perfis: [] as ReturnType<typeof pessoa>[], amizades: [] as { de: string; para: string; aceita: boolean; criada_em: string }[], treinos: [] as object[], numeros: [] as { id: string; dados: object }[], grupos: [] as E[], pedidosDeGrupo: [] as [string, E][], semPlacar: false, senha: '', recebidos: [] as unknown[], fora: false }
  await p.route(/supabase\.co\//, async (r) => {
    if (b.fora) return r.abort()
    const q = r.request()
    const cab = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }
    const json = (x: unknown, status = 200) => r.fulfill({ status, headers: cab, contentType: 'application/json', body: JSON.stringify(x) })
    if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cab })
    const rota = new URL(q.url()).pathname
    const corpo = q.postDataJSON()
    const user = { id: EU, aud: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: hoje }
    const sessao = { access_token: `x.${Buffer.from(JSON.stringify({ sub: EU, exp: 4e9 })).toString('base64url')}.x`, token_type: 'bearer', expires_in: 3600, refresh_token: 'r', user }
    if (rota.endsWith('/signup')) return json(sessao)
    if (rota.endsWith('/token')) return corpo.password === b.senha && corpo.email === `${b.perfis.find((x) => x.id === EU)?.usuario}@usuario.awesome-shape.invalid` ? json(sessao) : json({ code: 'invalid_credentials', error_code: 'invalid_credentials', msg: 'Invalid login credentials' }, 400)
    if (rota.endsWith('/user')) { if (corpo?.password) b.senha = corpo.password; return json(user) }
    if (rota.endsWith('/functions/v1/conta')) {
      if (b.perfis.some((x) => x.usuario === corpo.usuario && x.id !== EU) || corpo.usuario === 'ocupado') return json({ erro: 'usuario_em_uso' }, 409)
      if (corpo.senha) b.senha = corpo.senha
      const eu = b.perfis.find((x) => x.id === EU)
      if (eu) eu.usuario = corpo.usuario
      else b.perfis.push({ ...pessoa(EU, corpo.apelido, 'ABCDEFGHJK'), usuario: corpo.usuario, visual: null })
      return json({ usuario: corpo.usuario })
    }
    const cartao = (x: ReturnType<typeof pessoa>) => { const a = b.amizades.find((y) => [y.de, y.para].includes(x.id)); return { id: x.id, apelido: x.apelido, usuario: x.usuario, visual: x.visual, relacao: x.id === EU ? 'eu' : !a ? null : a.aceita ? 'amigos' : a.de === EU ? 'enviado' : 'recebido' } }
    if (rota.endsWith('/rpc/buscar_pessoas')) return json(b.gente.filter((x) => x.usuario!.startsWith(corpo.termo)).map(cartao))
    if (rota.endsWith('/rpc/ver_pessoa')) { const x = [...b.gente, ...b.perfis].find((y) => `@${y.usuario}` === corpo.chave || y.codigo === corpo.chave); return json(x ? cartao(x) : null) }
    if (rota.endsWith('/copias')) return json(b.copia ? [b.copia] : [])
    if (rota.endsWith('/rpc/guardar_copia')) {
      if (corpo.lida !== (b.copia?.versao ?? 0)) return json({ code: 'P0001', message: 'copia_mudou' }, 400)
      b.copia = { dados: corpo.novos, versao: corpo.lida + 1 }
      return json(b.copia.versao)
    }
    if (rota.endsWith('/rpc/agendar_avisos')) { b.agenda = corpo.lista; return r.fulfill({ status: 204, headers: cab }) }
    if (rota.endsWith('/rpc/chave_avisos')) return json('BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM')
    if (rota.endsWith('/rpc/registrar_aparelho')) { b.aparelhos = [corpo]; return r.fulfill({ status: 204, headers: cab }) }
    if (rota.endsWith('/rpc/esquecer_aparelho')) { b.aparelhos = []; return r.fulfill({ status: 204, headers: cab }) }
    if (rota.endsWith('/rpc/pendencias')) return json(b.amizades.filter((a) => a.para === EU && !a.aceita).length + b.treinos.length)
    if (rota.endsWith('/logout')) return r.fulfill({ status: 204, headers: cab })
    if (rota.endsWith('/rpc/pedir_amizade')) {
      if (corpo.codigo_amigo !== '@caio') return json({ code: 'P0001', message: 'codigo_errado' }, 400)
      b.amizades.push({ de: EU, para: CAIO, aceita: false, criada_em: new Date().toISOString() })
      return json('pedido')
    }
    if (rota.endsWith('/rpc/enviar_treino')) { b.recebidos.push(corpo); return r.fulfill({ status: 204, headers: cab }) }
    if (rota.endsWith('/rpc/apagar_conta')) { b.perfis = []; b.amizades = []; b.copia = null; return r.fulfill({ status: 204, headers: cab }) }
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
    if (q.method() === 'PATCH') { if (tabela === 'perfis') Object.assign(b.perfis.find((x) => x.id === EU)!, corpo); else b.amizades.forEach((a) => { if (a.para === EU) a.aceita = true }) }
    if (q.method() === 'DELETE') { if (tabela === 'treinos') b.treinos = []; else b.amizades = b.amizades.filter((a) => !q.url().includes(a.de === EU ? a.para : a.de)) }
    return r.fulfill({ status: 204, headers: cab })
  })
  return b
}
async function abrir(p: Page, rota = '/amigos') {
  await p.goto('./')
  await p.evaluate((perfil) => localStorage.setItem('awesome-shape', JSON.stringify({ v: 1, perfil, plano: [], prox: 0, meus: [{ nome: 'Meu peito', cor: 'azul', itens: [{ ex: 'push-up', s: 3, lo: 8, hi: 12, r: 90, rir: 2 }] }], cargas: {}, log: [], seguros: [], presilhas: 0, recorde: 0, voltas: 0, aulas: [], ativa: null, agenda: {}, pesos: [], meta: null, desafios: null, tema: 'auto' })), PERFIL)
  await p.goto(`./#${rota}`)
  await p.reload()
}
const bt = (p: Page, n: string) => p.getByRole('button', { name: n, exact: true })
async function preencher(p: Page, usuario = ' @Ana.Forte') {
  await p.getByLabel('Nome', { exact: true }).fill('  Ana ')
  await p.getByLabel('Usuário', { exact: true }).fill(usuario)
  await p.getByLabel('Senha', { exact: true }).fill('segredo-1')
  await p.locator('form').getByRole('button', { name: 'Criar conta' }).click()
}
async function criar(p: Page) {
  await preencher(p)
  await expect(p.getByRole('status')).toContainText('você é @ana.forte')
}

test('conta: usuário único, sair, entrar, trocar senha e apagar', async ({ page }) => {
  const b = await servidor(page)
  await abrir(page, '/perfil')
  // Quem não criou conta não fala com o servidor.
  expect(await page.evaluate(() => localStorage.getItem('awesome-shape-conta'))).toBeNull()
  await page.getByLabel('Usuário', { exact: true }).fill('a b')
  await expect(page.getByText(/^Use de 3 a 20 letras/)).toBeVisible()
  await preencher(page, 'ocupado')
  await expect(page.getByRole('status')).toContainText('já tem dono')
  await criar(page)
  expect(b.perfis[0]).toMatchObject({ apelido: 'Ana', usuario: 'ana.forte', visual: 0 })
  await expect(page.getByText('@ana.forte', { exact: true })).toBeVisible()

  page.on('dialog', (d) => void d.accept())
  await page.goto('./#/ajustes/conta')
  await page.getByText('Trocar senha').click()
  await page.getByLabel('Nova senha').fill('outra-senha')
  await bt(page, 'Salvar senha').click()
  await expect(page.getByRole('status')).toContainText('Senha trocada')
  await page.getByLabel(/^Aparecer na busca/).click()
  await expect(page.getByRole('status')).toContainText('Você saiu da busca')
  expect(b.perfis[0].na_busca).toBe(false)
  await bt(page, 'Sair da conta').click()
  await page.getByRole('link', { name: 'Criar conta ou entrar' }).click()

  await bt(page, 'Já tenho conta').click()
  await page.getByLabel('Usuário', { exact: true }).fill('ana.forte')
  await page.getByLabel('Senha', { exact: true }).fill('segredo-1')
  await bt(page, 'Entrar').click()
  await expect(page.getByRole('status')).toContainText('não conferem')
  await page.getByLabel('Senha', { exact: true }).fill('outra-senha')
  await bt(page, 'Entrar').click()
  await expect(page.getByRole('status')).toContainText('Você entrou')
  await expect.poll(() => b.copia?.dados).toContain('Meu peito')

  await page.goto('./#/ajustes/conta')
  await bt(page, 'Apagar conta').click()
  await expect(page.getByRole('status')).toContainText('Conta apagada')
  expect(b.perfis).toEqual([])
  expect(await page.evaluate(() => localStorage.getItem('awesome-shape-conta'))).toBeNull()
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('awesome-shape')!).meus.length)).toBe(1)
})

test('conta antiga, sem senha, escolhe usuário e mantém os amigos', async ({ page }) => {
  const b = await servidor(page)
  await abrir(page)
  await criar(page)
  Object.assign(b.perfis[0], { usuario: null })
  b.perfis.push(pessoa(BIA, 'Bia', 'BIABIABIAB', 3))
  b.amizades.push({ de: EU, para: BIA, aceita: true, criada_em: hoje })
  await page.reload()
  await page.getByLabel('Usuário', { exact: true }).fill('ana2')
  await page.getByLabel('Senha', { exact: true }).fill('segredo-2')
  await bt(page, 'Salvar usuário e senha').click()
  await expect(page.getByRole('status')).toContainText('você é @ana2')
  await expect(page.getByRole('button', { name: /^Bia/ })).toBeVisible()
})

test('amigos: aviso no botão Perfil, aceita pedido, atividade e treino recebido', async ({ page }) => {
  const b = await servidor(page)
  await abrir(page)
  await criar(page)
  b.perfis.push(pessoa(BIA, 'Bia', 'BIABIABIAB', 30))
  b.amizades.push({ de: BIA, para: EU, aceita: false, criada_em: new Date().toISOString() })
  b.treinos.push({ id: 't1', de: BIA, para: EU, ...TREINO })
  await page.goto('./#/')
  await page.getByRole('link', { name: 'Perfil, 2 novidades' }).click()
  await expect(page.getByRole('heading', { name: 'Bia', exact: true })).toBeVisible()
  await bt(page, 'Aceitar').click()
  await expect(page.getByRole('button', { name: /Bia.*30 dias seguidos, treinou hoje/ })).toBeVisible()
  await expect(page.locator('.atividade li')).toHaveText(/Bia.*Treinou\. 30 dias seguidos.*hoje/)

  await expect(page.getByText(/Pode incomodar onde você sente dor/)).toBeVisible()
  await bt(page, 'Salvar').click()
  await expect(page.getByRole('status')).toContainText('Peito da Bia')
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('awesome-shape')!).meus.map((d: { nome: string }) => d.nome))).toEqual(['Meu peito', 'Peito da Bia'])
  await page.getByRole('button', { name: /^Bia/ }).click()
  await expect(page.getByRole('dialog').locator('.emblemas .tem')).toHaveCount(1)
})

test('amigos: busca, pedido, cancelar, envio de treino e falta de internet', async ({ page }) => {
  const b = await servidor(page)
  await abrir(page)
  await criar(page)
  await bt(page, 'Adicionar amigo').click()
  const f = page.getByRole('dialog')
  await f.getByLabel('Nome ou usuário').fill('zzz')
  await expect(f.getByText(/^Ninguém com "zzz"/)).toBeVisible()
  await f.getByLabel('Nome ou usuário').fill('@cai')
  await bt(page, 'Adicionar Caio').click()
  await expect(f.getByRole('status')).toContainText('Falta a pessoa aceitar')
  await expect(f.getByText('Enviado', { exact: true })).toBeVisible()
  await f.getByText('1 pedido sem resposta').click()
  await bt(page, 'Cancelar').click()
  await expect(bt(page, 'Cancelar')).toBeHidden()
  await bt(page, 'Fechar').click()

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
  await expect(page.getByRole('button', { name: /^Bia/ })).toBeVisible()
})

test('convite por link: espera as perguntas, cria a conta e só falta confirmar', async ({ page }) => {
  const b = await servidor(page)
  await page.goto('./#/amigo/Caio')
  await expect(page.getByText(/^O convite do seu amigo está guardado/)).toBeVisible()
  // Termina as perguntas.
  await abrir(page, '/')
  await expect(page.getByRole('heading', { name: '@caio quer treinar com você' })).toBeVisible()
  await preencher(page)
  await expect(page.getByRole('heading', { name: 'Caio', exact: true })).toBeVisible()
  await bt(page, 'Enviar pedido de amizade').click()
  await expect(page.getByText('Pedido enviado. Falta Caio aceitar.')).toBeVisible()
  expect(b.amizades).toMatchObject([{ de: EU, para: CAIO, aceita: false }])
  // Não volta a abrir sozinho, e o código antigo e o link errado também têm resposta.
  await page.goto('./#/')
  await expect(page.getByRole('link', { name: 'Perfil', exact: true })).toBeVisible()
  await page.goto('./#/amigos/CAIOCAIOCA')
  await expect(page.getByText('Pedido enviado. Falta Caio aceitar.')).toBeVisible()
  await page.goto('./#/amigo/ninguem%')
  await expect(page.getByRole('heading', { name: 'Pessoa não encontrada' })).toBeVisible()
})

test('perfil sem conta: nome, visual e foto ficam no aparelho', async ({ page }) => {
  await abrir(page, '/estatistica')
  await page.getByRole('link', { name: 'Perfil', exact: true }).click()
  await bt(page, 'Editar perfil').click()
  await page.getByLabel('Nome', { exact: true }).last().fill('Ana')
  await bt(page, 'Corpo feminino na barra fixa').click()
  await bt(page, 'Salvar perfil').click()
  await expect(page.getByRole('heading', { name: 'Ana', exact: true })).toBeVisible()
  await page.reload()
  await expect(page.locator('.cartao-perfil .avatar img')).toHaveAttribute('src', /perfis\/9\.webp$/)
  await bt(page, 'Editar perfil').click()
  await page.getByLabel('Foto de perfil').setInputFiles('public/icones/192.png')
  await expect(bt(page, 'Tirar foto')).toBeVisible()
  await bt(page, 'Salvar perfil').click()
  await expect(page.locator('.cartao-perfil .avatar img')).toHaveAttribute('src', /^data:image\/jpeg;base64,/)
  // Continua valendo depois de reabrir, e no botão do alto.
  await page.goto('./#/plano')
  await page.reload()
  await expect(page.locator('.botao-perfil img')).toHaveAttribute('src', /^data:image\/jpeg;base64,/)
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
      expect(await page.evaluate(() => [...document.querySelectorAll('main button, main a:not(p a)')].filter((x) => x.getBoundingClientRect().height < 44 && x.getClientRects().length).map((x) => x.textContent))).toEqual([])
    }
  }
  await expect(page.locator('form').getByRole('button', { name: 'Criar conta' })).toBeVisible()
  await confere()
  await criar(page)
  b.perfis.push(pessoa(BIA, 'Wwwwwwwwwwwwwwwwwwwwwwww', 'BIABIABIAB', 365), pessoa(CAIO, 'Caio', 'CAIOCAIOCA', 1))
  b.amizades.push({ de: BIA, para: EU, aceita: true, criada_em: hoje }, { de: CAIO, para: EU, aceita: false, criada_em: hoje }, { de: EU, para: 'x', aceita: false, criada_em: hoje })
  b.treinos.push({ id: 't1', de: BIA, para: EU, ...TREINO })
  await page.reload()
  await expect(bt(page, 'Aceitar')).toBeVisible()
  await confere()
  for (const rota of ['/perfil', '/ajustes/conta', '/amigo/caio']) { await page.goto(`./#${rota}`); await expect(page.locator('main section, main h2').first()).toBeVisible(); await page.waitForTimeout(400); await confere() }
  await page.goto('./#/amigos')
  await expect(bt(page, 'Aceitar')).toBeVisible()
  if (process.env.FOTOS) for (const tema of ['light', 'dark'] as const) { await page.emulateMedia({ colorScheme: tema }); await page.screenshot({ path: `${process.env.FOTOS}/amigos-${tema}.png`, fullPage: true }) }
})

const segunda = () => { const d = new Date(`${hoje}T12:00Z`); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d.toISOString().slice(0, 10) }
const numeros = (kg: number, extra = {}) => { const p = { dias: 1, kg, reps: 20, min: 50, rec: 1, esf: 90, tex: 300 }; return { semana: { de: segunda(), ...p }, mes: { de: hoje.slice(0, 7), ...p }, marcas: [['push-up', 30, 0]], ultimo: { d: hoje, nome: 'Peito forte', min: 50, kg, ex: [['push-up', 30, 0]] }, ...extra } }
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
  await expect(page.getByRole('dialog').getByText(/^Ligue a comparação/)).toBeVisible()
  b.numeros.push({ id: BIA, dados: numeros(500) })
  await bt(page, 'Ligar comparação').click()
  await expect(page.locator('main > [role=status]')).toContainText('Comparação ligada')
  const meu = b.numeros.find((x) => x.id === EU)!
  expect(meu.dados).toMatchObject({ semana: { kg: 600, reps: 22, min: 30, dias: 1 }, ultimo: { nome: 'Peito' } })
  expect(JSON.stringify(meu)).not.toContain('83.7')

  const f = page.getByRole('dialog')
  await expect(f.getByRole('row', { name: '600 kg Carga total 500 kg' })).toBeVisible()
  await expect(f.getByRole('row', { name: '12 rep. Flexão de braço 30 rep.' })).toBeVisible()
  await expect(f.getByText(/^Peito forte, /)).toBeVisible()
  await bt(page, 'Fechar').click()
  await page.getByRole('button', { name: /^Caio/ }).click()
  await expect(f.getByText('Caio ainda não ligou a comparação de números.')).toBeVisible()
  await bt(page, 'Fechar').click()
  await page.goto('./#/ajustes/conta')
  await page.getByLabel(/^Comparar números/).click()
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

  await bt(page, 'Ligar comparação').click()
  await expect(page.getByRole('status')).toContainText('Comparação ligada')
  Object.assign(b.grupos[0], { pendentes: 0, total: 3, membros: b.perfis.map((p) => ({ ...p, numeros: p.id === BIA ? numeros(900) : null })) })
  b.grupos.push({ id: 'g2', nome: 'Turma da manhã', aceito: false, convidado_por: 'Bia', total: 4, pendentes: 0, membros: [] })
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Convite: Turma da manhã' })).toBeVisible()
  await bt(page, 'Recusar').click()
  await expect(page.getByRole('heading', { name: /^Convite/ })).toBeHidden()
  const lugares = page.locator('.placar-grupo li')
  // Bia: 3 dias seguidos, 90% do melhor dela e 5 minutos por exercício. Caio não compara.
  await expect(lugares.first()).toHaveText(/1º.*Bia.*56 pts.*Sequência 4, intensidade 32, tempo 20/)
  await expect(lugares.last()).toHaveText(/–.*Caio.*não compara/)
  // As opções do período dividem a largura toda, cada uma em uma linha.
  const periodo = page.getByRole('group', { name: 'Período' })
  const [todo, ...partes] = await periodo.evaluate((g) => [g, ...g.querySelectorAll('button')].map((x) => x.getBoundingClientRect().width))
  expect(partes[0] + partes[1]).toBeGreaterThan(todo * 0.9)
  if (process.env.FOTOS) for (const tema of ['light', 'dark'] as const) { await page.emulateMedia({ colorScheme: tema }); await page.locator('section', { has: periodo }).screenshot({ path: `${process.env.FOTOS}/grupo-${tema}.png` }) }
  await page.getByLabel('Ordenar por').selectOption('kg')
  await expect(lugares).toHaveText([/1º.*Bia.*900 kg/, /2º.*Ana \(você\).*600 kg/, /–.*Caio.*não compara/])
  await page.getByLabel('Ordenar por').selectOption('seguidos')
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
  await expect(page.getByRole('heading', { name: 'Novo grupo' })).toBeHidden()
})

const local = (p: Page): Promise<E> => p.evaluate(() => JSON.parse(localStorage.getItem('awesome-shape')!))
const gravado = (b: Servidor): E => JSON.parse(b.copia?.dados ?? 'null')
const treinar = (p: Page, nome: string) => p.evaluate(([d, n]) => { const e = JSON.parse(localStorage.getItem('awesome-shape')!); e.log.push({ d, tipo: 'treino', nome: n, cor: 'azul', min: 30, ex: [{ id: 'push-up', s: [[12, 0]] }] }); localStorage.setItem('awesome-shape', JSON.stringify(e)) }, [hoje, nome])

test('histórico na conta: outro celular entra, responde só dores e saúde, e os dois se juntam', async ({ page, browser }) => {
  const b = await servidor(page)
  await abrir(page, '/perfil')
  await page.evaluate(() => { const e = JSON.parse(localStorage.getItem('awesome-shape')!); e.plano = [{ nome: 'Plano da Ana', cor: 'azul', itens: [{ ex: 'push-up', s: 3, lo: 8, hi: 12, r: 90, rir: 2 }] }]; e.pesos = [{ d: '2026-12-01', kg: 83.7 }]; localStorage.setItem('awesome-shape', JSON.stringify(e)) })
  await treinar(page, 'Primeiro')
  await page.reload()
  await criar(page)
  await expect.poll(() => gravado(b)?.log.length).toBe(1)
  for (const x of ['83.7', 'punho']) expect(b.copia!.dados).not.toContain(x)

  const outro = await browser.newContext({ serviceWorkers: 'block' })
  const p2 = await outro.newPage()
  await servidor(p2, b)
  await p2.goto('./')
  await bt(p2, 'Já tenho conta').click()
  await p2.getByLabel('Usuário', { exact: true }).fill('ana.forte')
  await p2.getByLabel('Senha', { exact: true }).fill('segredo-1')
  await bt(p2, 'Entrar').click()
  await expect(p2.getByText(/^Seu histórico chegou/)).toBeVisible()
  await bt(p2, 'Continuar').click()
  await p2.getByText('Nenhum destes').click()
  await bt(p2, 'Continuar').click()
  await expect(p2.getByRole('heading', { name: '1 dia seguido' })).toBeVisible()
  expect(await local(p2)).toMatchObject({ log: [{ nome: 'Primeiro' }], plano: [{ nome: 'Plano da Ana' }], pesos: [], perfil: { dores: [], restrito: false } })

  // Cada um treina sem saber do outro.
  await treinar(p2, 'Do segundo')
  await p2.reload()
  await expect.poll(() => gravado(b).log.length).toBe(2)
  await treinar(page, 'Do primeiro')
  await page.reload()
  await expect.poll(() => gravado(b).log.length).toBe(3)
  expect((await local(page)).log.map((x: E) => x.nome).sort()).toEqual(['Do primeiro', 'Do segundo', 'Primeiro'])
  expect((await local(page)).pesos).toHaveLength(1)

  // Desligar apaga do servidor, e o outro aparelho para de enviar.
  page.on('dialog', (d) => void d.accept())
  await page.goto('./#/ajustes/conta')
  await expect(page.getByText(/^Em dia desde/)).toBeVisible()
  await page.getByLabel('Guardar histórico na conta').click()
  await expect(page.getByRole('status')).toContainText('A cópia foi apagada')
  expect(b.copia!.dados).toBeNull()
  await p2.reload()
  await p2.goto('./#/ajustes/conta')
  await expect(p2.getByLabel('Guardar histórico na conta')).not.toBeChecked()
  expect((await local(p2)).log).toHaveLength(2)
  expect(b.copia!.dados).toBeNull()
  await outro.close()
})

test('quem já tinha conta decide antes de o histórico sair do celular', async ({ page }) => {
  const b = await servidor(page)
  await abrir(page)
  await criar(page)
  await page.evaluate(() => localStorage.removeItem('awesome-shape-copia'))
  b.copia = null
  await page.goto('./#/')
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Seu histórico agora cabe na conta' })).toBeVisible()
  await page.waitForTimeout(2500)
  expect(b.copia).toBeNull()
  await bt(page, 'Guardar na conta').click()
  await expect(page.getByRole('heading', { name: 'Seu histórico agora cabe na conta' })).toBeHidden()
  await expect.poll(() => gravado(b)?.meus.length).toBe(1)
})

test('treinos de outra conta não se misturam sem a pessoa dizer', async ({ page }) => {
  const b = await servidor(page)
  await abrir(page, '/perfil')
  await treinar(page, 'Da outra')
  await page.reload()
  await criar(page)
  await expect.poll(() => gravado(b)?.log.length).toBe(1)
  await page.evaluate(() => { const g = JSON.parse(localStorage.getItem('awesome-shape-copia')!); localStorage.setItem('awesome-shape-copia', JSON.stringify({ ...g, dono: 'outra-pessoa' })) })
  b.copia = { dados: JSON.stringify({ ...gravado(b), log: [], meus: [] }), versao: 7 }
  const antes = b.copia.dados
  page.on('dialog', (d) => void d.accept())
  await page.goto('./#/')
  await page.reload()
  await expect(page.getByRole('heading', { name: 'De quem são estes treinos?' })).toBeVisible()
  expect(b.copia.dados).toBe(antes)
  await bt(page, 'São de outra pessoa: tirar daqui').click()
  await expect(page.getByText(/^Seu histórico chegou/)).toBeVisible()
  expect((await local(page)).log).toEqual([])
})

/** O serviço de notificação do navegador, de mentira. */
const comAvisos = (page: Page) => page.addInitScript(() => {
    let inscrito: object | null = null
    const nova = () => ({ endpoint: 'https://fcm.googleapis.com/fcm/send/x', toJSON: () => ({ endpoint: 'https://fcm.googleapis.com/fcm/send/x', keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) } }), unsubscribe: async () => { inscrito = null; return true } })
    const reg = { pushManager: { getSubscription: async () => inscrito, subscribe: async (o: { applicationServerKey: Uint8Array }) => { if (o.applicationServerKey.length !== 65) throw new Error('chave'); return (inscrito = nova()) } } }
    const w = window as unknown as Record<string, unknown>
    w.PushManager ??= class {}
    w.Notification = { permission: localStorage.getItem('pode') ?? 'default', requestPermission: async () => { localStorage.setItem('pode', 'granted'); (w.Notification as { permission: string }).permission = 'granted'; return 'granted' } }
    Object.defineProperty(navigator, 'serviceWorker', { value: { ready: Promise.resolve(reg), getRegistration: async () => reg, register: async () => reg, addEventListener: () => {}, controller: null } })
  })
test('notificações: quem chega sem conta diz sim uma vez, e elas ligam sozinhas', async ({ page }) => {
  await comAvisos(page)
  const b = await servidor(page)
  await abrir(page)
  await page.goto('./#/')
  await bt(page, 'Ligar notificações').click()
  await expect(page.getByText('as notificações ligam sozinhas')).toBeVisible()
  expect(b.aparelhos).toEqual([])
  await page.goto('./#/')
  await expect(page.getByRole('heading', { name: 'Falta só a conta' })).toBeVisible()
  // Sem animação: no meio da entrada da tela, o contraste ainda não é o final.
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0].html}`)).toEqual([])
  }
  await page.getByRole('link', { name: 'Criar conta ou entrar' }).click()
  await criar(page)
  await expect.poll(() => b.aparelhos.length).toBe(1)
  await expect.poll(() => b.agenda.length).toBeGreaterThan(0)
  await page.goto('./#/')
  await expect(page.locator('main')).toBeVisible()
  await expect(page.getByRole('heading', { name: /Posso cutucar|Falta só/ })).toHaveCount(0)
})

test('notificações: quem diz não, não é perguntado de novo', async ({ page }) => {
  await comAvisos(page)
  await servidor(page)
  await abrir(page)
  await page.goto('./#/')
  await bt(page, 'Agora não').click()
  await page.reload()
  await expect(page.locator('main')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Posso cutucar você?' })).toHaveCount(0)
})

test('notificações: sim e depois não, sem conta, não liga nada', async ({ page }) => {
  await comAvisos(page)
  const b = await servidor(page)
  await abrir(page)
  await page.goto('./#/')
  await bt(page, 'Ligar notificações').click()
  await expect(page.getByText('as notificações ligam sozinhas')).toBeVisible()
  await page.goto('./#/')
  await bt(page, 'Agora não').click()
  await page.goto('./#/perfil')
  await criar(page)
  await page.reload()
  await page.waitForTimeout(2500)
  expect(b.aparelhos).toEqual([])
})

test('notificações: no Safari do iPhone, o convite ensina a instalar', async ({ page }) => {
  await page.addInitScript(() => { delete (window as unknown as Record<string, unknown>).PushManager; Object.defineProperty(navigator, 'userAgent', { value: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X)' }) })
  await servidor(page)
  await abrir(page)
  await page.goto('./#/')
  await expect(page.getByText('Abrir como App da Web')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Criar conta' })).toBeVisible()
})

test('notificações: liga na Casa, agenda os avisos, escolhe quais e desliga', async ({ page }) => {
  await comAvisos(page)
  const b = await servidor(page)
  await abrir(page)
  await criar(page)
  await treinar(page, 'Hoje')
  await page.goto('./#/')
  await page.reload()
  await bt(page, 'Ligar notificações').click()
  await expect(page.getByRole('heading', { name: 'Posso cutucar você?' })).toBeHidden()
  expect(b.aparelhos).toMatchObject([{ fuso: 'America/Sao_Paulo', amigos: true }])
  await expect.poll(() => b.agenda.map((a: E) => a.tipo)).toContain('volta')
  expect(b.agenda.some((a: E) => a.dia === hoje)).toBe(false)

  await page.goto('./#/ajustes/avisos')
  await page.getByLabel(/^Saudade/).click()
  await expect.poll(() => b.agenda.map((a: E) => a.tipo)).not.toContain('volta')
  await page.getByRole('checkbox', { name: /^Amigos/ }).click()
  await expect.poll(() => b.aparelhos[0].amigos).toBe(false)
  for (const tema of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: tema, reducedMotion: 'reduce' })
    expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0].html}`)).toEqual([])
  }
  await bt(page, 'Desligar neste aparelho').click()
  await expect(page.getByRole('status')).toContainText('desligadas neste aparelho')
  expect(b.aparelhos).toEqual([])
})

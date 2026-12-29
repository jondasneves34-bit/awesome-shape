import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'

const dia = (n: number) => { const d = new Date(); d.setHours(12); d.setDate(d.getDate() - n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
const HOJE = new Date().getDay()
const SEMANA = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']
const bt = (p: Page, n: string | RegExp) => p.getByRole('button', { name: n, exact: typeof n === 'string' })
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type E = any
const ler = (p: Page): Promise<E> => p.evaluate(() => JSON.parse(localStorage.getItem('awesome-shape')!))
/** Muda o estado salvo e reabre o app, como se dias tivessem passado. */
async function com(p: Page, x: object) {
  await p.evaluate((y) => localStorage.setItem('awesome-shape', JSON.stringify({ ...JSON.parse(localStorage.getItem('awesome-shape')!), ...y })), x)
  await p.evaluate(() => history.replaceState(null, '', './'))
  await p.reload()
}
const passado = (...ns: number[]) => ns.map((n) => ({ d: dia(n), tipo: 'treino', nome: 'Empurrar', cor: 'vermelha', min: 40, ex: [{ id: 'push-up', s: [[10, 0]] }] }))

/** Respostas já dadas neste processo, para só repetir as perguntas quando elas mudam. */
const prontos = new Map<string, string>()
/** Responde tudo. Treina hoje, a menos que `folga`. */
async function entrar(p: Page, o: { modo?: string; lugar?: RegExp; folga?: boolean; doente?: boolean } = {}) {
  await p.goto('./')
  const chave = JSON.stringify([o.modo, o.lugar?.source, o.folga, o.doente])
  const pronto = prontos.get(chave)
  if (pronto) {
    await p.evaluate((e) => localStorage.setItem('awesome-shape', e), pronto)
    await p.reload()
    await expect(p.getByRole('navigation', { name: 'Principal' })).toBeVisible()
    return
  }
  await expect(bt(p, 'Montar meu treino')).toBeDisabled()
  await p.getByText('Tenho 18 anos ou mais').click()
  await bt(p, 'Montar meu treino').click()
  await bt(p, 'Continuar').click()
  await p.getByRole('radio', { name: new RegExp(`^${o.modo ?? 'Musculação'}`) }).click()
  await bt(p, 'Continuar').click()
  await p.getByRole('radio', { name: /Já tenho base/ }).click()
  await bt(p, 'Continuar').click()
  if (o.modo) { await p.getByLabel('flexões', { exact: true }).fill('12'); await p.getByLabel('barras fixas', { exact: true }).fill('3'); await bt(p, 'Continuar').click() }
  for (const [i, d] of SEMANA.entries()) {
    const quer = o.folga ? i === (HOJE + 1) % 7 || i === (HOJE + 3) % 7 : i === HOJE || i === (HOJE + 2) % 7 || i === (HOJE + 4) % 7
    const b = bt(p, d)
    if ((await b.getAttribute('aria-pressed')) !== String(quer)) await b.click()
  }
  await bt(p, 'Continuar').click()
  await bt(p, 'Continuar').click()
  await bt(p, o.lugar ?? /^Academia/).click()
  await bt(p, 'Continuar').click()
  await bt(p, 'Continuar').click()
  await expect(bt(p, 'Continuar')).toBeDisabled()
  await p.getByText(o.doente ? 'Pressão alta sem controle' : 'Nenhum destes').click()
  await bt(p, 'Continuar').click()
  await bt(p, 'Continuar').click()
  await bt(p, 'Começar').click()
  await expect(p.getByRole('navigation', { name: 'Principal' })).toBeVisible()
  // A escolha da tela do treino tem teste próprio, em recursos.
  await com(p, { vista: 'um' })
  prontos.set(chave, await p.evaluate(() => localStorage.getItem('awesome-shape')!))
}

// Desenhar 3D por software é lento: só estes testes usam. Os outros conferem também o treino sem 3D.
const COM_3D = /primeiro dia|entender|todas as telas|3D aparece|corpo 3D|sem internet/
test.beforeEach(async ({ page }, info) => {
  page.on('pageerror', (e) => { throw e })
  if (!COM_3D.test(info.title)) await page.route('**/data/**', (r) => r.abort())
})

test('primeiro dia: perguntas, treino rápido completo e anilha na barra', async ({ page }) => {
  await entrar(page)
  await expect(page.getByRole('heading', { name: 'Awesome Shape' })).toBeInViewport({ ratio: 1 })
  await expect(page.getByRole('heading', { name: /^0/ })).toBeVisible()
  await page.getByRole('link', { name: 'Começar' }).click()
  await page.getByRole('radio', { name: /Só tenho 10 minutos/ }).click()
  await bt(page, /^Começar /).click()
  const proximo = bt(page, 'Já descansei').or(bt(page, 'Concluir série')).or(bt(page, 'Pronto'))
  for (let i = 0; i < 20; i++) {
    await expect(proximo).toBeVisible()
    if (await bt(page, 'Pronto').isVisible()) break
    if (await bt(page, 'Já descansei').isVisible()) { await bt(page, 'Já descansei').click(); continue }
    const peso = page.getByLabel('quilos', { exact: true })
    if (await peso.isVisible()) await peso.fill('20')
    const antes = JSON.stringify((await ler(page)).ativa)
    await bt(page, 'Concluir série').click()
    // A tela só troca depois de o estado mudar.
    await expect.poll(async () => JSON.stringify((await ler(page)).ativa)).not.toBe(antes)
    await expect(bt(page, 'Já descansei').or(bt(page, 'Pronto'))).toBeVisible()
  }
  await expect(page.getByRole('heading', { name: '1 dia A barra começou.' })).toBeVisible()
  await bt(page, 'Pronto').click()
  await expect(page.getByText('O dia de hoje está na barra')).toBeVisible()
  const e = await ler(page)
  expect(e.log).toHaveLength(1)
  expect(e.log[0]).toMatchObject({ d: dia(0), tipo: 'rapido' })
  expect(e.prox).toBe(1)
  expect(Object.values(e.cargas).some((c: E) => c.kg === 20)).toBe(true)
})

test('fechar o app no meio do treino não perde séries', async ({ page }) => {
  await entrar(page)
  await bt(page, 'Começar treino').click()
  await bt(page, 'Pular').click()
  await page.getByLabel('repetições', { exact: true }).fill('9')
  await bt(page, 'Concluir série').click()
  await expect(page.getByText('Próxima: série 2')).toBeVisible()
  await page.reload()
  await expect(page.getByText('Próxima: série 2')).toBeVisible()
  await page.goto('./#/')
  await bt(page, 'Continuar treino').click()
  await bt(page, 'Já descansei').click()
  await expect(page.getByLabel('repetições', { exact: true })).toHaveValue('9')
})

test('peso com vírgula, campo apagado e botões', async ({ page }) => {
  await entrar(page)
  await bt(page, 'Começar treino').click()
  await bt(page, 'Pular').click()
  const reps = page.getByLabel('repetições', { exact: true })
  await reps.fill('')
  await expect(bt(page, 'Concluir série')).toBeDisabled()
  const peso = page.getByLabel('quilos', { exact: true })
  await peso.click()
  await peso.pressSequentially('22.5')
  await reps.fill('8')
  await expect(peso).toHaveValue('22.5')
  await bt(page, 'Mais repetições').click()
  await bt(page, 'Concluir série').click()
  await expect(bt(page, 'Já descansei')).toBeVisible()
  expect((await ler(page)).ativa.feitas[0]).toEqual([[9, 22.5]])
})

test('topo da faixa em todas as séries sobe a carga', async ({ page }) => {
  await entrar(page)
  await bt(page, 'Começar treino').click()
  await bt(page, 'Pular').click()
  const { ativa } = await ler(page)
  const item = ativa.dia.itens[0]
  for (let s = 0; s < item.s; s++) {
    await page.getByLabel('repetições', { exact: true }).fill(String(item.hi))
    await page.getByLabel('quilos', { exact: true }).fill('40')
    await bt(page, 'Concluir série').click()
    await bt(page, 'Já descansei').click()
  }
  await bt(page, 'Sair').click()
  await bt(page, 'Encerrar e contar o dia').click()
  await expect(page.getByText(/sobe para 4[25](,5)? kg na próxima/)).toBeVisible()
  expect((await ler(page)).cargas[item.ex].kg).toBeGreaterThan(40)
})

test('calistenia avança de variação no plano inteiro', async ({ page }) => {
  await entrar(page, { modo: 'Calistenia', lugar: /^Parque/ })
  const { plano } = await ler(page)
  const k = plano[0].itens.findIndex((i: E) => i.esc === 'flexao')
  expect(plano[0].itens[k].ex).toBe('push-up')
  await bt(page, 'Começar treino').click()
  await bt(page, 'Pular').click()
  for (let i = 0; i < k; i++) await bt(page, 'Pular').click()
  await expect(page.getByLabel('quilos', { exact: true })).toHaveCount(0)
  for (let s = 0; s < plano[0].itens[k].s; s++) {
    await page.getByLabel('repetições', { exact: true }).fill('15')
    await bt(page, 'Concluir série').click()
    await bt(page, 'Já descansei').click()
  }
  await bt(page, 'Sair').click()
  await bt(page, 'Encerrar e contar o dia').click()
  await expect(page.getByText('Você passou de nível')).toBeVisible()
  const ids = (await ler(page)).plano.flatMap((d: E) => d.itens.map((i: E) => i.ex))
  expect(ids).toContain('diamond-push-ups')
  expect(ids).not.toContain('push-up')
})

test('descanso ativo soma um dia', async ({ page }) => {
  await entrar(page, { folga: true })
  await expect(page.getByText('Dia de recuperar')).toBeVisible()
  await com(page, { log: passado(1) })
  await bt(page, 'Começar mobilidade').click()
  for (let i = 0; i < 5; i++) {
    await bt(page, 'Começar 60 segundos').click()
    await bt(page, /^Parar em/).click()
  }
  await expect(page.getByRole('heading', { name: /^2/ })).toBeVisible()
  expect((await ler(page)).log.at(-1)).toMatchObject({ tipo: 'mobilidade', cor: 'branca' })
})

test('presilha segura um dia perdido; sem ela, quebra e a volta dá bônus', async ({ page }) => {
  await entrar(page, { folga: true })
  await com(page, { log: passado(4, 3, 2), presilhas: 1, recorde: 3 })
  await expect(page.getByText('Uma presilha segurou o dia que você perdeu.')).toBeVisible()
  await expect(page.getByRole('heading', { name: /^3/ })).toBeVisible()
  await com(page, { log: passado(9, 8, 7), seguros: [], presilhas: 0, recorde: 3 })
  await expect(page.getByRole('heading', { name: /^0/ })).toBeVisible()
  await expect(page.getByText('voltar rende uma presilha')).toBeVisible()
  await bt(page, 'Começar mobilidade').click()
  await bt(page, 'Começar 60 segundos').click()
  await bt(page, /^Parar em/).click()
  await bt(page, 'Sair').click()
  await bt(page, 'Encerrar e contar o dia').click()
  await expect(page.getByText('Que bom ter você de volta')).toBeVisible()
  expect(await ler(page)).toMatchObject({ presilhas: 1, recorde: 3, voltas: 1 })
})

test('sétimo dia fecha a barra', async ({ page }) => {
  await entrar(page, { folga: true })
  await com(page, { log: passado(6, 5, 4, 3, 2, 1), recorde: 6 })
  await expect(page.getByText('Falta 1 dia para fechar a barra.')).toBeVisible()
  await bt(page, 'Começar mobilidade').click()
  await bt(page, 'Começar 60 segundos').click()
  await bt(page, /^Parar em/).click()
  await bt(page, 'Sair').click()
  await bt(page, 'Encerrar e contar o dia').click()
  await expect(page.getByText('Barra fechada!')).toBeVisible()
  await expect(page.locator('.anilha.feita')).toHaveCount(7)
  expect((await ler(page)).presilhas).toBe(1)
})

test('trocar exercício e avisar dor mudam o treino e o plano', async ({ page }) => {
  await entrar(page)
  await bt(page, 'Começar treino').click()
  await bt(page, 'Pular').click()
  const antes = (await ler(page)).ativa.dia.itens[0].ex
  await bt(page, 'Trocar').click()
  await page.getByRole('dialog').locator('.linha').first().click()
  expect((await ler(page)).ativa.dia.itens[0].ex).not.toBe(antes)
  await bt(page, 'Está doendo').click()
  await page.getByRole('dialog').getByRole('button', { name: 'Ombro' }).click()
  const e = await ler(page)
  expect(e.perfil.dores).toEqual(['ombro'])
  const ids = [...e.ativa.dia.itens, ...e.plano.flatMap((d: E) => d.itens)].map((i: E) => i.ex)
  expect(ids.filter((i) => /overhead-press|dips/.test(i))).toEqual([])
})

test('triagem de saúde libera só mobilidade', async ({ page }) => {
  await entrar(page, { doente: true })
  await expect(bt(page, 'Começar mobilidade')).toBeVisible()
  await page.getByRole('link', { name: 'Começar' }).click()
  await expect(page.getByRole('radio')).toHaveCount(1)
  await page.getByRole('link', { name: 'Plano' }).click()
  await expect(page.getByText('guardado até a liberação do seu médico')).toBeVisible()
  await expect(bt(page, 'Montar um treino')).toHaveCount(0)
  await page.goto('./#/ex/barbell-squat')
  await expect(bt(page, 'Pôr em um treino')).toHaveCount(0)
})

test('entender o movimento: previsão, passos, erros e porquê', async ({ page }) => {
  await entrar(page)
  await page.goto('./#/ex/barbell-bench-press')
  await page.getByRole('link', { name: 'Entender o movimento' }).click()
  await expect(bt(page, 'Continuar')).toBeDisabled()
  await bt(page, 'Peito').click()
  await expect(page.getByText('Isso.')).toBeVisible()
  await bt(page, 'Continuar').click()
  await page.getByLabel(/quadro a quadro/).fill('500')
  await expect(bt(page, 'Rodar')).toBeVisible()
  await bt(page, 'Continuar').click()
  await expect(page.getByRole('heading', { name: 'Cotovelos abrem demais' })).toBeVisible()
  await bt(page, 'Certo').click()
  await expect(bt(page, 'Certo')).toHaveAttribute('aria-pressed', 'true')
  await bt(page, 'Continuar').click()
  await bt(page, 'O peito para de trabalhar').click()
  await expect(page.getByText('Quase.')).toBeVisible()
  await bt(page, 'Entendi o movimento').click()
  await expect(page.getByRole('heading', { name: 'Supino reto com barra' })).toBeVisible()
  expect((await ler(page)).aulas).toEqual(['barbell-bench-press'])
})

test('montar um treino próprio com a busca', async ({ page }) => {
  await entrar(page)
  await page.getByRole('link', { name: 'Plano' }).click()
  await bt(page, 'Montar um treino').click()
  await page.getByLabel('Nome do treino').fill('Costas de sexta')
  await page.getByLabel('Nome do treino').blur()
  await bt(page, 'Acrescentar exercício').click()
  await page.getByLabel('Buscar exercício').fill('remada maquina')
  await page.getByRole('dialog').locator('.linha').first().click()
  await expect(page.locator('main > .linhas li')).toHaveCount(1)
  await page.locator('main > .linhas .linha').click()
  await bt(page, 'Mais séries').click()
  await page.getByRole('dialog').getByLabel('Fechar').click()
  await bt(page, 'Começar este treino').click()
  await bt(page, 'Pular').click()
  expect((await ler(page)).ativa).toMatchObject({ tipo: 'livre', dia: { nome: 'Costas de sexta', itens: [{ s: 4 }] } })
})

test('backup vai e volta; arquivo estranho não muda nada', async ({ page }) => {
  await entrar(page)
  await com(page, { log: passado(3, 2, 1), recorde: 3 })
  await page.goto('./#/ajustes/dados')
  const [baixado] = await Promise.all([page.waitForEvent('download'), bt(page, 'Salvar cópia').click()])
  const copia = readFileSync((await baixado.path())!)
  await com(page, { log: [], recorde: 0 })
  await page.goto('./#/ajustes/dados')
  page.on('dialog', (d) => d.accept())
  const campo = page.getByLabel('Arquivo de backup')
  await campo.setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"v":1,"plano":[{"itens":[{"ex":"nada"}]}]}') })
  await expect(page.getByText('não é um backup válido')).toBeVisible()
  expect((await ler(page)).log).toHaveLength(0)
  await campo.setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: copia })
  await expect(page.getByText('Backup restaurado.')).toBeVisible()
  expect((await ler(page)).log).toHaveLength(3)
})

test('dados ilegíveis são guardados, não apagados', async ({ page }) => {
  await page.goto('./')
  await page.evaluate(() => localStorage.setItem('awesome-shape', '{quebrado'))
  await page.reload()
  await expect(bt(page, 'Montar meu treino')).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('awesome-shape-ilegivel'))).toBe('{quebrado')
})

test('todas as telas: sem corte lateral, toque de 44 px e acessíveis, no claro e no escuro', async ({ page }) => {
  test.setTimeout(180000)
  await entrar(page)
  await com(page, { log: passado(3, 2, 1), recorde: 30, quadros: ['fogo', 'emblemas', 'desafios', 'atividade', 'musculos', 'tempo', 'recordes', 'cargas', 'marcas', 'total', 'peso'], pesos: [{ d: dia(9), kg: 82 }, { d: dia(1), kg: 81 }], meta: { kg: 76, de: 82, d: dia(9) } })
  const rotas = ['/', '/plano', '/plano/0', '/exercicios', '/ex/barbell-bench-press', '/ex/wall-push', '/ex/barbell-bench-press/entenda', '/comecar', '/estatistica', '/historico', '/historico/0', '/historico/novo', '/fotos', '/compartilhar/0', '/importar', '/perfil', '/ajustes', '/ajustes/treino', '/ajustes/avisos', '/ajustes/dados', '/ajustes/sobre', '/perguntas']
  for (const r of rotas) {
    await page.goto(`./#${r}`)
    await page.locator('main h1, main input').first().waitFor()
    await page.waitForTimeout(500)
    for (const w of [320, 390]) {
      await page.setViewportSize({ width: w, height: 700 })
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${r} em ${w}`).toBeLessThanOrEqual(0)
      expect(await page.locator('.seletor button').evaluateAll((l) => l.filter((x) => x.scrollWidth > x.clientWidth).map((x) => x.textContent)), `opções em ${r}, ${w}`).toEqual([])
    }
    // O botão Perfil não pode cobrir o título.
    const cobre = await page.evaluate(() => { const b = document.querySelector('.botao-perfil'), h = document.querySelector('main h1'); if (!b || !h) return false; const f = document.createRange(); f.selectNodeContents(h); const [x, y] = [b.getBoundingClientRect(), f.getBoundingClientRect()]; const fim = Math.max(y.right, ...[...h.querySelectorAll('*')].map((e) => e.getBoundingClientRect().left + e.scrollWidth)); return y.top < x.bottom && fim > x.left && getComputedStyle(h).textAlign !== 'center' })
    expect(cobre, `botão Perfil sobre o título em ${r}`).toBe(false)
    expect(await page.locator('.logo').evaluateAll((l) => l.filter((x) => x.scrollWidth > x.clientWidth).length), `logo em ${r}`).toBe(0)
    const pequenos = await page.locator('main button:visible, nav a:visible').evaluateAll((l) => l.filter((b) => b.getBoundingClientRect().height < 43.5).map((b) => b.textContent))
    expect(pequenos, r).toEqual([])
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme })
      const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()
      expect(violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.html.slice(0, 120)).join(' | ')}`), `${r} ${colorScheme}`).toEqual([])
    }
  }
})

test('aparência: acompanha o celular e aceita escolha fixa', async ({ page }) => {
  const cor = () => page.locator('.ajustes section').first().evaluate((x) => getComputedStyle(x).backgroundColor)
  const barra = () => page.locator('meta[name=theme-color]').evaluateAll((l) => l.map((m) => (m as HTMLMetaElement).content))
  await page.emulateMedia({ colorScheme: 'light' })
  await entrar(page)
  await page.goto('./#/ajustes/aparencia')
  const clara = await cor()
  await page.emulateMedia({ colorScheme: 'dark' })
  await expect.poll(cor).not.toBe(clara)
  const escura = await cor()
  await bt(page, 'Clara').click()
  await expect.poll(cor).toBe(clara)
  await page.reload()
  await expect.poll(cor).toBe(clara)
  expect(await barra()).toEqual(['#f3f4f6', '#f3f4f6'])
  await page.emulateMedia({ colorScheme: 'light' })
  await bt(page, 'Escura').click()
  await expect.poll(cor).toBe(escura)
  expect(await barra()).toEqual(['#0e1115', '#0e1115'])
})

test('planejar um dia de descanso e começar por ele', async ({ page }) => {
  await entrar(page, { folga: true })
  await page.getByRole('link', { name: 'Plano' }).click()
  await bt(page, /Hoje ?Descanso/).click()
  await bt(page, 'Marcar cardio leve').click()
  await expect(page.locator('.dia-verde', { hasText: 'Cardio leve' })).toBeVisible()
  await page.getByRole('link', { name: 'Casa' }).click()
  await bt(page, 'Começar treino').click()
  await bt(page, 'Pular').click()
  await bt(page, /^Começar \d+ minutos/).click()
  await bt(page, /^Parar em/).click()
  await bt(page, 'Pronto').click()
  const e = await ler(page)
  expect(e.log).toHaveLength(1)
  expect(e.agenda).toEqual({})
  expect(e.prox).toBe(0)
  await page.getByRole('link', { name: 'Plano' }).click()
  await expect(page.locator('.dia-verde', { hasText: 'feito em' })).toBeVisible()
})

test('cronômetro para fora do treino e guarda o tempo de cada exercício', async ({ page }) => {
  // Adianta só a hora: congelar o relógio inteiro pararia também as animações.
  await page.addInitScript(() => { const real = Date.now; let mais = 0; Date.now = () => real() + mais; Object.assign(window, { adianta: (ms: number) => { mais += ms } }) })
  const adianta = (ms: number) => page.evaluate((x) => (window as unknown as { adianta: (n: number) => void }).adianta(x), ms)
  await entrar(page)
  await bt(page, 'Começar treino').click()
  await bt(page, 'Pular').click()
  await adianta(60000)
  await expect(page.getByLabel('Tempo de treino')).toHaveText(/^1:0\d$/)
  await bt(page, 'Sair').click()
  await bt(page, 'Pausar e voltar depois').click()
  await expect.poll(async () => (await ler(page)).ativa.pausada).toBeTruthy()
  await adianta(300000)
  await page.getByRole('link', { name: 'Começar' }).click()
  await bt(page, 'Continuar treino').click()
  await expect(page.getByLabel('Tempo de treino')).toHaveText(/^1:0\d$/)
  await page.getByLabel('repetições', { exact: true }).fill('9')
  await bt(page, 'Concluir série').click()
  const { ativa } = await ler(page)
  expect(ativa.gasto[0]).toBeGreaterThanOrEqual(59)
  expect(ativa.gasto[0]).toBeLessThan(75)
})

test('peso e meta: gráfico, chegada com festa e nova meta', async ({ page }) => {
  await entrar(page)
  await bt(page, 'Adicionar peso e meta').click()
  await expect(bt(page, 'Salvar')).toBeDisabled()
  await page.getByLabel('peso de hoje', { exact: true }).fill('80')
  await page.getByLabel('meta de peso', { exact: true }).fill('76')
  await bt(page, 'Salvar').click()
  await expect(page.getByText('Faltam 4 kg')).toBeVisible()
  await expect(page.getByRole('img', { name: /Meta de 76 kg, por volta de/ })).toBeVisible()
  await com(page, { pesos: [{ d: dia(20), kg: 80 }], meta: { kg: 76, de: 80, d: dia(20) } })
  await bt(page, 'Registrar peso de hoje').click()
  await page.getByLabel('peso de hoje', { exact: true }).fill('75.8')
  await bt(page, 'Salvar').click()
  await expect(page.getByRole('heading', { name: 'Você chegou lá!' })).toBeVisible()
  await expect(page.locator('.confete')).toBeAttached()
  await bt(page, 'Continuar').click()
  await expect(bt(page, 'Definir nova meta')).toBeVisible()
  expect((await ler(page)).meta.feita).toBe(dia(0))
})

test('Estatística: chama, emblemas e quadros à escolha', async ({ page }) => {
  await entrar(page, { folga: true })
  await com(page, { log: passado(4, 3, 2, 1), recorde: 25 })
  await page.getByRole('link', { name: 'Estatística' }).click()
  await expect(page.locator('.fogos .aceso')).toHaveCount(4)
  await expect(page.locator('.emblemas .tem')).toHaveText(/Ferro Quente/)
  await com(page, { log: passado(6, 5), recorde: 25, presilhas: 0 })
  await page.getByRole('link', { name: 'Estatística' }).click()
  await expect(page.locator('.fogo.aceso')).toHaveCount(0)
  await expect(page.locator('.fogos .apagado')).toHaveCount(2)
  await bt(page, 'Força').click()
  await bt(page, 'Planejados').click()
  await bt(page, 'Personalizar quadros').click()
  await page.getByLabel('Emblemas').uncheck()
  await page.getByLabel('Recordes').check()
  await bt(page, 'Pronto').click()
  await expect(page.getByRole('heading', { name: 'Emblemas' })).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Recordes' })).toBeVisible()
})

test('tocar no corpo 3D aparece filtrando a lista', async ({ page }) => {
  await entrar(page)
  await page.getByRole('link', { name: 'Exercícios' }).click()
  await expect(page.locator('.boneco .corpo[data-fase=pronto]')).toBeVisible({ timeout: 20000 })
  const c = page.locator('.boneco .corpo canvas')
  const { width, height } = (await c.boundingBox())!
  await c.click({ position: { x: width * 0.46, y: height * 0.27 } })
  await expect(page.locator('.busca .linha em').first()).toHaveText('Peito')
  await bt(page, 'Tirar filtro Peito').click()
  await expect(bt(page, 'Tirar filtro Peito')).toBeHidden()
})

test('corpo 3D: com zoom, o dedo também sobe e desce; sem zoom, só gira', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await entrar(page)
  await page.getByRole('link', { name: 'Exercícios' }).click()
  await expect(page.locator('.boneco .corpo[data-fase=pronto]')).toBeVisible({ timeout: 20000 })
  const c = page.locator('.boneco .corpo canvas')
  const { x, y, width, height } = (await c.boundingBox())!
  // O desenho para quando nada muda: duas fotos iguais seguidas são a imagem final.
  const foto = async () => { let a = ''; for (;;) { await page.waitForTimeout(250); const b = (await c.screenshot()).toString('base64'); if (a === b) return a; a = b } }
  const arrasta = (dy: number) => c.evaluate((el, [px, py, d]) => {
    const e = (t: string, cy: number) => el.dispatchEvent(new PointerEvent(t, { pointerId: 1, pointerType: 'touch', isPrimary: true, bubbles: true, button: t === 'pointermove' ? -1 : 0, buttons: t === 'pointerup' ? 0 : 1, clientX: px, clientY: cy, pageX: px, pageY: cy } as PointerEventInit))
    el.setPointerCapture = () => {}
    e('pointerdown', py)
    for (let i = 1; i <= 8; i++) e('pointermove', py + (d * i) / 8)
    e('pointerup', py + d)
  }, [x + width * 0.9, y + height / 2, dy])
  const gesto = () => c.evaluate((el) => (el as HTMLElement).style.touchAction)
  const antes = await foto()
  await arrasta(90)
  expect(await foto()).toBe(antes)
  expect(await gesto()).toBe('pan-y')
  await c.evaluate((el, [px, py]) => { for (let i = 0; i < 12; i++) el.dispatchEvent(new WheelEvent('wheel', { deltaY: -120, clientX: px, clientY: py, bubbles: true, cancelable: true })) }, [x + width / 2, y + height / 2])
  await expect(bt(page, 'Tirar zoom')).toBeVisible()
  expect(await gesto()).toBe('none')
  const perto = await foto()
  await arrasta(90)
  const cima = await foto()
  expect(cima).not.toBe(perto)
  // Há um limite: insistir não tira o corpo da tela.
  for (let i = 0; i < 12; i++) await arrasta(120)
  const topo = await foto()
  await arrasta(120)
  expect(await foto()).toBe(topo)
  await bt(page, 'Tirar zoom').click()
  await expect(bt(page, 'Tirar zoom')).toBeHidden()
  expect(await gesto()).toBe('pan-y')
})

test('exercícios: um botão guarda os filtros, com aviso do que está em uso', async ({ page }) => {
  await entrar(page)
  await page.getByRole('link', { name: 'Exercícios' }).click()
  await bt(page, 'Filtros').click()
  const f = page.getByRole('dialog')
  await bt(page, 'Mobilidade').click()
  await f.getByLabel('Músculo', { exact: true }).selectOption('Chest')
  expect(await f.evaluate((d) => d.scrollWidth - d.clientWidth)).toBe(0)
  await f.getByText(/^Só o que serve para mim/).click()
  await f.getByText(/^Só o que serve para mim/).click()
  await f.getByRole('button', { name: /^Ver \d+ exercícios?$/ }).click()
  await expect(bt(page, 'Filtros, 2 em uso')).toBeVisible()
  await bt(page, 'Tirar filtro Mobilidade').click()
  await expect(page.locator('.busca .linha em').first()).toHaveText('Peito')
  await bt(page, 'Filtros, 1 em uso').click()
  await bt(page, 'Limpar filtros').click()
  await f.getByRole('button', { name: /^Ver/ }).click()
  await expect(bt(page, 'Filtros')).toBeVisible()
})

test('3D aparece de verdade', async ({ page }) => {
  await entrar(page)
  await page.goto('./#/ex/pull-ups')
  await expect(page.locator('.corpo[data-fase=pronto]')).toBeVisible({ timeout: 20000 })
})

test('funciona sem internet', async ({ page, context, browserName }) => {
  test.skip(browserName === 'webkit', 'O WebKit do Playwright não roda service worker offline')
  await entrar(page)
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload()
  await page.goto('./#/ex/pull-ups')
  await expect(page.locator('.corpo[data-fase=pronto]')).toBeVisible({ timeout: 20000 })
  await page.waitForTimeout(800)
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Barra fixa', exact: true })).toBeVisible()
  await expect(page.locator('.corpo[data-fase=pronto]')).toBeVisible({ timeout: 20000 })
})

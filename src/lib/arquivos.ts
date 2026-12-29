import { lerCsv } from './planilha'

/** Uma aba de planilha, ou o arquivo inteiro. */
export interface Folha { nome: string; linhas: string[][] }
const LIMITE = 25e6
const erro = (t: string) => new Error(t)

const entidades = (s: string) => s.replace(/&(#x?[0-9a-f]+|lt|gt|amp|quot|apos);/gi, (_, n: string) => (n[0] === '#' ? String.fromCodePoint(Math.min(0x10ffff, n[1].toLowerCase() === 'x' ? parseInt(n.slice(2), 16) : Number(n.slice(1)))) : { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" }[n.toLowerCase()]!))

/** Lê os arquivos pedidos de dentro de um ZIP (Word e Excel são ZIPs de XML). */
export async function abrirZip(b: Uint8Array, quer: (nome: string) => boolean): Promise<Map<string, string>> {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength)
  let fim = b.length - 22
  while (fim >= 0 && v.getUint32(fim, true) !== 0x06054b50) fim--
  if (fim < 0) throw erro('Este arquivo parece incompleto. Baixe de novo e tente outra vez.')
  const saida = new Map<string, string>()
  let total = 0
  for (let p = v.getUint32(fim + 16, true), n = v.getUint16(fim + 10, true); n > 0; n--) {
    const [modo, tam, a, x, c, onde] = [v.getUint16(p + 10, true), v.getUint32(p + 20, true), v.getUint16(p + 28, true), v.getUint16(p + 30, true), v.getUint16(p + 32, true), v.getUint32(p + 42, true)]
    const nome = new TextDecoder().decode(b.subarray(p + 46, p + 46 + a))
    p += 46 + a + x + c
    if (!quer(nome)) continue
    const de = onde + 30 + v.getUint16(onde + 26, true) + v.getUint16(onde + 28, true)
    const dados = b.slice(de, de + tam)
    const partes: Uint8Array[] = []
    if (modo === 0) partes.push(dados)
    else {
      const r = new Blob([dados]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader()
      for (let x = await r.read(); !x.done; x = await r.read()) {
        // Um arquivo pequeno pode se expandir sem fim.
        if ((total += x.value.length) > 60e6) { void r.cancel(); throw erro('Este arquivo é grande demais para uma ficha de treino.') }
        partes.push(x.value)
      }
    }
    saida.set(nome, await new Blob(partes as BlobPart[]).text())
  }
  return saida
}

/** Texto do Word: cada parágrafo ou linha de tabela vira uma linha. */
export function lerWord(xml: string): Folha[] {
  const linhas: string[][] = []
  let linha: string[] = [], campo = '', tabela = 0
  const fecha = () => { linha.push(campo.trim()); campo = ''; if (linha.some(Boolean)) linhas.push(linha); linha = [] }
  for (const [tag, texto] of xml.matchAll(/<w:t(?: [^>]*)?>([^<]*)<\/w:t>|<w:tab\/>|<w:br[^>]*>|<\/w:p>|<\/w:tc>|<w:tr[ >]|<\/w:tr>/g)) {
    if (texto !== undefined) campo += entidades(texto)
    else if (tag.startsWith('<w:tr')) { if (campo.trim()) fecha(); tabela++ }
    else if (tag === '</w:tr>') { tabela--; if (linha.some(Boolean)) linhas.push(linha); linha = []; campo = '' }
    else if (tag === '</w:tc>') { linha.push(campo.trim()); campo = '' }
    else if (tabela > 0) campo += '\n'
    else if (tag === '<w:tab/>') { linha.push(campo.trim()); campo = '' }
    else fecha()
  }
  if (campo.trim()) fecha()
  return [{ nome: '', linhas }]
}

export function lerExcel(z: Map<string, string>): Folha[] {
  const textos = (x: string) => entidades([...x.replace(/<rPh[\s\S]*?<\/rPh>/g, '').matchAll(/<t(?: [^>]*)?>([^<]*)<\/t>/g)].map((m) => m[1]).join(''))
  const comuns = [...(z.get('xl/sharedStrings.xml') ?? '').matchAll(/<si>([\s\S]*?)<\/si>|<si\/>/g)].map((m) => textos(m[1] ?? ''))
  const alvo = new Map([...(z.get('xl/_rels/workbook.xml.rels') ?? '').matchAll(/<Relationship ([^>]*)>/g)].map((m) => [/\bId="([^"]*)"/.exec(m[1])?.[1], /\bTarget="([^"]*)"/.exec(m[1])?.[1]]))
  return [...(z.get('xl/workbook.xml') ?? '').matchAll(/<sheet ([^>]*)>/g)].flatMap(([, a]) => {
    const onde = alvo.get(/\br:id="([^"]*)"/.exec(a)?.[1])
    const xml = onde && z.get(onde.startsWith('/') ? onde.slice(1) : `xl/${onde}`)
    if (!xml || /state="(very)?hidden"/i.test(a)) return []
    const linhas = [...xml.matchAll(/<row[ >][\s\S]*?<\/row>/g)].map(([r]) => {
      const l: string[] = []
      for (const [, attr, dentro] of r.matchAll(/<c ([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const col = [.../\br="([A-Z]+)/.exec(attr)?.[1] ?? ''].reduce((t, c) => t * 26 + c.charCodeAt(0) - 64, 0) - 1
        const tipo = /\bt="(\w+)"/.exec(attr)?.[1]
        const v = /<v>([^<]*)<\/v>/.exec(dentro ?? '')?.[1] ?? ''
        const texto = tipo === 's' ? comuns[Number(v)] ?? '' : tipo === 'inlineStr' ? textos(dentro ?? '') : tipo === 'e' ? '' : entidades(v)
        if (col < 200) l[col < 0 ? l.length : col] = texto.trim()
      }
      return Array.from(l, (x) => x ?? '')
    }).filter((l) => l.some(Boolean))
    return [{ nome: entidades(/\bname="([^"]*)"/.exec(a)?.[1] ?? ''), linhas }]
  })
}

interface Pedaco { x: number; y: number; w: number; h: number; t: string }
/** Junta pedaços soltos de texto em linhas, pela posição na página. */
export function porPosicao(l: Pedaco[]): string[][] {
  const linhas: { y: number; h: number; itens: Pedaco[] }[] = []
  for (const i of [...l].filter((x) => x.t.trim()).sort((a, b) => a.y - b.y)) {
    const ult = linhas[linhas.length - 1]
    if (ult && Math.abs(i.y - ult.y) < Math.max(3, Math.min(ult.h, i.h) * 0.5)) ult.itens.push(i)
    else linhas.push({ y: i.y, h: i.h, itens: [i] })
  }
  return emColunas(linhas.map((x) => x.itens))
}
const TITULO = /^\W*(exerc|s[eé]rie|sets?$|rep|carga|peso|desc|interv|movimento|treino$|semana$|dia$|data$|seg|ter[cç]?a?$|ter[cç]a|qua|qui|sex|s[aá]b|dom)/i
/** Separa cada linha em colunas. Depois de um cabeçalho, cada texto vai para a coluna mais perto, e uma célula vazia não desloca as outras. */
export function emColunas(linhas: Pedaco[][]): string[][] {
  let cab: number[] | null = null
  return linhas.map((itens) => {
    const cel: { x: number; t: string }[] = []
    let fim = -Infinity
    const linha = [...itens].sort((a, b) => a.x - b.x)
    linha.forEach((i, n) => {
      // Um traço sozinho no vão entre colunas é ruído da foto. Colado às palavras, faz parte do texto.
      const antes = linha[n - 1], depois = linha[n + 1]
      if (!/[\p{L}\d+]/u.test(i.t) && !(antes && depois && i.x - antes.x - antes.w < i.h * 0.4 && depois.x - i.x - i.w < i.h * 0.4)) return
      const vao = i.x - fim
      if (!cel.length || vao > i.h * 0.9) cel.push({ x: i.x, t: i.t })
      else cel[cel.length - 1].t += (vao > i.h * 0.12 ? ' ' : '') + i.t
      fim = i.x + i.w
    })
    const lista = cel.map((c) => ({ x: c.x, t: c.t.replace(/\s+/g, ' ').replace(/^[—–“”"'|_.,-]+\s*(?=[\p{L}\d])/u, '').trim() })).filter((c) => /[\p{L}\d]/u.test(c.t))
    if (lista.length > 1 && lista.filter((c) => TITULO.test(c.t)).length >= Math.max(2, lista.length * 0.6)) { cab = lista.map((c) => c.x); return lista.map((c) => c.t) }
    // Título partido em dois pedaços, logo depois de uma tabela.
    if (lista.length === 2 && /^(treino|dia|ficha|semana)\s+\S{1,2}\s\D*$/i.test(lista.map((c) => c.t).join(' '))) return [lista.map((c) => c.t).join(' - ')]
    if (!cab || lista.length < 2) return lista.map((c) => c.t)
    const saida: string[] = cab.map(() => '')
    for (const c of lista) { const k = cab.reduce((m, x, n) => (Math.abs(x - c.x) < Math.abs(cab![m] - c.x) ? n : m), 0); saida[k] = `${saida[k]} ${c.t}`.trim() }
    return saida
  }).filter((l) => l.length)
}

const LEITOR = () => new URL(`${import.meta.env.BASE_URL}leitor/`, location.href).href
type Avisa = (texto: string) => void

/** Lê texto de fotos no próprio aparelho. Nenhuma imagem sai dele. */
async function lerImagens(imgs: AsyncIterable<HTMLCanvasElement>, avisa: Avisa): Promise<string[][]> {
  avisa('Preparando o leitor de fotos. Na primeira vez, baixa cerca de 5 MB.')
  const { createWorker, OEM, PSM } = await import('tesseract.js')
  const w = await createWorker('por', OEM.LSTM_ONLY, { workerPath: `${LEITOR()}worker.min.js`, corePath: `${LEITOR()}core.wasm.js`, langPath: LEITOR().slice(0, -1), workerBlobURL: false, cacheMethod: 'none', errorHandler: () => {}, logger: (m) => { if (m.status === 'recognizing text') avisa(`Lendo a foto: ${Math.round(m.progress * 100)}%`) } })
  try {
    await w.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_COLUMN, preserve_interword_spaces: '1' })
    const linhas: string[][] = []
    for await (const c of imgs) {
      const { data } = await w.recognize(c, { rotateAuto: true }, { text: false, blocks: true })
      const altura = (b: { y0: number; y1: number }) => b.y1 - b.y0
      linhas.push(...emColunas((data.blocks ?? []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines)).sort((a, b) => a.bbox.y0 - b.bbox.y0).map((l) => { const h = l.words.map((x) => altura(x.bbox)).sort((a, b) => a - b)[l.words.length >> 1] ?? 10; return l.words.map((x) => ({ t: x.text, x: x.bbox.x0, y: x.bbox.y0, w: x.bbox.x1 - x.bbox.x0, h: h * 1.25 })) })))
    }
    return linhas
  } finally { void w.terminate() }
}

/** Tons de cinza sem a sombra: cada ponto é comparado com o claro em volta dele, não com a foto inteira. */
function clarear(c: HTMLCanvasElement) {
  const g = c.getContext('2d', { willReadFrequently: true })!
  const [L, A] = [c.width, c.height], [l, a] = [Math.max(2, Math.round(L / 40)), Math.max(2, Math.round(A / 40))]
  const mini = document.createElement('canvas')
  mini.width = l; mini.height = a
  const m = mini.getContext('2d', { willReadFrequently: true })!
  m.imageSmoothingQuality = 'high'
  m.drawImage(c, 0, 0, l, a)
  const cinza = (p: Uint8ClampedArray, i: number) => (p[i] * 77 + p[i + 1] * 150 + p[i + 2] * 29) >> 8
  const f = m.getImageData(0, 0, l, a).data
  const fundo = Float32Array.from({ length: l * a }, (_, i) => cinza(f, i * 4))
  // Tela em modo escuro: letra clara em fundo escuro. O leitor espera o contrário.
  const inverte = [...fundo].sort((x, y) => x - y)[fundo.length >> 1] < 90
  // O claro da vizinhança: a letra escurece a média, o papel em volta não.
  const claro = fundo.map((_, i) => { let v = 0; const x = i % l, y = (i / l) | 0; for (let j = Math.max(0, y - 1); j <= Math.min(a - 1, y + 1); j++) for (let k = Math.max(0, x - 1); k <= Math.min(l - 1, x + 1); k++) { const n = fundo[j * l + k]; v = Math.max(v, inverte ? 255 - n : n) } return Math.max(40, v) })
  const d = g.getImageData(0, 0, L, A), p = d.data
  for (let y = 0; y < A; y++) for (let x = 0; x < L; x++) {
    const i = (y * L + x) * 4, n = cinza(p, i)
    const r = (inverte ? 255 - n : n) / claro[Math.min(a - 1, ((y * a) / A) | 0) * l + Math.min(l - 1, ((x * l) / L) | 0)]
    p[i] = p[i + 1] = p[i + 2] = Math.max(0, Math.min(255, (r - 0.35) * 460)); p[i + 3] = 255
  }
  g.putImageData(d, 0, 0)
  return c
}

async function* daFoto(f: File) {
  let img: ImageBitmap
  try { img = await createImageBitmap(f) } catch { throw erro('Não consegui abrir esta imagem. Tente uma foto JPEG ou PNG.') }
  // Letra pequena demais ou foto enorme atrapalham a leitura.
  const k = Math.min(2.5, 2400 / Math.max(img.width, img.height))
  const c = document.createElement('canvas')
  c.width = Math.round(img.width * k)
  c.height = Math.round(img.height * k)
  const g = c.getContext('2d', { willReadFrequently: true })!
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height)
  g.drawImage(img, 0, 0, c.width, c.height)
  img.close()
  yield clarear(c)
}

async function lerPdf(b: Uint8Array, avisa: Avisa): Promise<Folha[]> {
  avisa('Abrindo o PDF.')
  const pdf = await import('pdfjs-dist/legacy/build/pdf.mjs')
  pdf.GlobalWorkerOptions.workerSrc = `${LEITOR()}pdf.worker.min.mjs`
  const tarefa = pdf.getDocument({ data: b })
  try {
    const doc = await tarefa.promise.catch((e: Error) => { throw erro(e.name === 'PasswordException' ? 'Este PDF tem senha. Salve uma cópia sem senha e tente de novo.' : 'Não consegui abrir este PDF. Tente uma foto da ficha.') })
    const linhas: string[][] = []
    const paginas = Math.min(doc.numPages, 12)
    for (let n = 1; n <= paginas; n++) {
      const pg = await doc.getPage(n)
      const alto = pg.getViewport({ scale: 1 }).height
      const { items } = await pg.getTextContent()
      linhas.push(...porPosicao(items.flatMap((i) => ('str' in i ? [{ t: i.str, x: i.transform[4], y: alto - i.transform[5], w: i.width, h: Math.hypot(i.transform[2], i.transform[3]) || i.height || 10 }] : []))))
    }
    if (linhas.flat().join('').length >= 20) return [{ nome: '', linhas }]
    // PDF escaneado: as páginas são fotos.
    const desenha = async function* () {
      for (let n = 1; n <= Math.min(paginas, 4); n++) {
        const pg = await doc.getPage(n)
        const v = pg.getViewport({ scale: 1 })
        const viewport = pg.getViewport({ scale: 2200 / Math.max(v.width, v.height) })
        const c = document.createElement('canvas')
        c.width = viewport.width; c.height = viewport.height
        await pg.render({ canvas: c, viewport, background: '#fff' }).promise
        yield clarear(c)
      }
    }
    return [{ nome: '', linhas: await lerImagens(desenha(), avisa) }]
  } finally { void tarefa.destroy() }
}

/** Texto colado ou de arquivo. Com tabulação ou cara de CSV, vira tabela. */
export function lerTexto(t: string): Folha[] {
  const limpo = t.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  const linhas = limpo.split('\n').filter((l) => l.trim())
  const tabela = linhas.length > 1 && (linhas.some((l) => l.includes('\t')) || ['\t', ';', ','].some((s) => linhas.filter((l) => l.split(s).length > 2).length > linhas.length * 0.6))
  return [{ nome: '', linhas: tabela ? lerCsv(limpo).map((l) => l.map((c) => c.trim())) : linhas.map((l) => [l.trim()]) }]
}
const decodifica = (b: Uint8Array) => { try { return new TextDecoder('utf-8', { fatal: true }).decode(b) } catch { return new TextDecoder('windows-1252').decode(b) } }

/** Reconhece o arquivo pelo conteúdo, não só pelo nome. */
export async function lerArquivo(f: File, avisa: Avisa): Promise<Folha[]> {
  if (f.size > LIMITE) throw erro('Este arquivo passa de 25 MB. Mande só a página do treino, ou uma foto.')
  if (f.type.startsWith('image/') || /\.(jpe?g|png|webp|heic|heif|gif|bmp)$/i.test(f.name)) return [{ nome: '', linhas: await lerImagens(daFoto(f), avisa) }]
  const b = new Uint8Array(await f.arrayBuffer())
  const inicio = String.fromCharCode(...b.subarray(0, 1024))
  if (inicio.includes('%PDF-')) return lerPdf(b, avisa)
  if (inicio.startsWith('PK')) {
    const z = await abrirZip(b, (n) => /^(word\/document\.xml|xl\/(workbook\.xml|sharedStrings\.xml|_rels\/workbook\.xml\.rels|worksheets\/[^/]+\.xml))$/.test(n))
    if (z.has('word/document.xml')) return lerWord(z.get('word/document.xml')!)
    if (z.has('xl/workbook.xml')) return lerExcel(z)
    throw erro('Não conheço este tipo de arquivo. Salve como PDF, Word ou Excel, ou mande uma foto.')
  }
  if (inicio.startsWith('\xd0\xcf\x11\xe0')) throw erro('Este é um arquivo antigo do Word ou Excel. Abra e salve como .docx, .xlsx ou PDF.')
  if (b.subarray(0, 1024).includes(0)) throw erro('Não conheço este tipo de arquivo. Use PDF, Word, Excel, foto ou texto.')
  return lerTexto(decodifica(b))
}

/** Endereço de uma planilha do Google. */
export const planilhaDoGoogle = (t: string) => /^\s*https:\/\/docs\.google\.com\/spreadsheets\/(?:u\/\d+\/)?d\/([\w-]{20,})\S*\s*$/.exec(t)?.[1] ?? null
export async function lerGoogle(id: string): Promise<Folha[]> {
  let r: Response
  try { r = await fetch(`https://docs.google.com/spreadsheets/d/${id}/export?format=xlsx`, { credentials: 'omit', referrerPolicy: 'no-referrer' }) } catch { throw erro('Não consegui abrir a planilha. Confira a internet e, no Google, use Compartilhar, "Qualquer pessoa com o link".') }
  if (!r.ok || !/spreadsheet/.test(r.headers.get('content-type') ?? '')) throw erro('Esta planilha é privada. No Google, use Compartilhar, "Qualquer pessoa com o link", ou baixe como Excel.')
  return lerArquivo(new File([await r.blob()], 'planilha.xlsx'), () => {})
}

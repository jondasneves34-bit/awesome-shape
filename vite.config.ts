import { copyFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import preact from '@preact/preset-vite'
import { defineConfig, type Plugin } from 'vite'

/** Leitores de PDF e de foto, servidos pelo próprio app: nada vem de outro site. */
const LEITOR = { 'worker.min.js': 'tesseract.js/dist/worker.min.js', 'core.wasm.js': 'tesseract.js-core/tesseract-core-simd-lstm.wasm.js', 'por.traineddata.gz': '@tesseract.js-data/por/4.0.0_best_int/por.traineddata.gz', 'pdf.worker.min.mjs': 'pdfjs-dist/legacy/build/pdf.worker.min.mjs' }
const leitor = (): Plugin => ({
  name: 'leitor',
  configResolved(c) {
    if (process.env.VITEST) return
    mkdirSync(`${c.publicDir}/leitor`, { recursive: true })
    for (const [n, de] of Object.entries(LEITOR)) copyFileSync(`node_modules/${de}`, `${c.publicDir}/leitor/${n}`)
  },
})
/** Preenche o service worker com a lista de arquivos do build, para o app abrir offline desde a primeira visita. */
const offline = (): Plugin => ({
  name: 'offline',
  apply: 'build',
  closeBundle() {
    const lista = ['./', './manifest.webmanifest', ...readdirSync('dist/assets').filter((f) => !/^(pdf|src)-/.test(f)).map((f) => `./assets/${f}`), ...readdirSync('dist/icones').map((f) => `./icones/${f}`)]
    const versao = createHash('sha256').update(lista.join() + readFileSync('dist/index.html', 'utf8')).digest('hex').slice(0, 10)
    writeFileSync('dist/sw.js', readFileSync('src/sw.js', 'utf8').replace('__LISTA__', JSON.stringify(lista)).replace('__VERSAO__', versao))
  },
})
export default defineConfig({ base: './', plugins: [preact({ reactAliasesEnabled: false }), leitor(), offline()], resolve: { alias: { react: fileURLToPath(new URL('./src/vidro/react.ts', import.meta.url)) } }, build: { target: 'es2022', chunkSizeWarningLimit: 900 }, test: { include: ['testes/*.test.ts'], testTimeout: 30000 } } as never)

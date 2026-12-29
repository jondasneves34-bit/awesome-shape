import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import preact from '@preact/preset-vite'
import { defineConfig, type Plugin } from 'vite'

/** Preenche o service worker com a lista de arquivos do build, para o app abrir offline desde a primeira visita. */
const offline = (): Plugin => ({
  name: 'offline',
  apply: 'build',
  closeBundle() {
    const lista = ['./', './manifest.webmanifest', ...readdirSync('dist/assets').map((f) => `./assets/${f}`), ...readdirSync('dist/icones').map((f) => `./icones/${f}`)]
    const versao = createHash('sha256').update(lista.join() + readFileSync('dist/index.html', 'utf8')).digest('hex').slice(0, 10)
    writeFileSync('dist/sw.js', readFileSync('src/sw.js', 'utf8').replace('__LISTA__', JSON.stringify(lista)).replace('__VERSAO__', versao))
  },
})
export default defineConfig({ base: './', plugins: [preact({ reactAliasesEnabled: false }), offline()], resolve: { alias: { react: fileURLToPath(new URL('./src/vidro/react.ts', import.meta.url)) } }, build: { target: 'es2022', chunkSizeWarningLimit: 900 }, test: { include: ['testes/*.test.ts'], testTimeout: 30000 } } as never)

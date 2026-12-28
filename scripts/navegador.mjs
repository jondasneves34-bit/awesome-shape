// Usa um Chromium do Playwright já instalado, para não baixar outro só para tirar fotos.
import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
export function chromium() {
  const raiz = join(process.env.LOCALAPPDATA ?? '', 'ms-playwright')
  if (!existsSync(raiz)) return undefined
  const pasta = readdirSync(raiz).filter((d) => d.startsWith('chromium_headless_shell')).sort().pop()
  if (!pasta) return undefined
  const dentro = readdirSync(join(raiz, pasta)).find((d) => d.startsWith('chrome'))
  const exe = dentro && readdirSync(join(raiz, pasta, dentro)).find((f) => /headless.shell(\.exe)?$/.test(f))
  return exe ? join(raiz, pasta, dentro, exe) : undefined
}

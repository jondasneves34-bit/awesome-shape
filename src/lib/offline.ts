import { Library } from '../player/asset'
import { BRACO_ALTO } from '../player/malha'
import { ex, type Sexo } from './base'

const RAIZ = import.meta.env.BASE_URL
let rodando = false
/** Baixa aos poucos os exercícios do plano. O service worker guarda o que passa por aqui. */
export async function guardarOffline(ids: string[], sexo: Sexo) {
  if (rodando || !navigator.serviceWorker?.controller) return
  if ((navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return
  rodando = true
  const lib = new Library(`${RAIZ}data`)
  try {
    await fetch(lib.skin(sexo))
    await fetch(`${RAIZ}data/musculos/${sexo}.bin`)
    for (const id of new Set(ids)) {
      if (ex(id).meu) continue
      if (ex(id).gif) { await fetch(`${RAIZ}gifs/${id}.gif`); continue }
      const h = (await lib.clip(id, sexo)).header
      await lib.rig(h.rig)
      if (BRACO_ALTO.has(id)) await lib.rig(`body-overhead-${sexo}`)
      for (const n of [h.prop, h.stationary, ...(h.pieces ?? []).map(([p]) => p), ...(h.rigid ?? [])]) if (n) await lib.equipment(n)
    }
  } catch { /* sem rede: continua na próxima abertura */ } finally { rodando = false }
}

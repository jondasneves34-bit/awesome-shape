import { useEffect, useState } from 'preact/hooks'

/** Fotos e vídeos ficam no banco do navegador, só neste aparelho. Bytes, e não Blob: o Safari já perdeu Blobs guardados. */
export interface Midia { id: string; d: string; tipo: string; dados: ArrayBuffer }
export type Loja = 'fotos' | 'exercicios'
const BANCO = 'awesome-shape-midia'

const promessa = <T,>(r: IDBRequest<T>) => new Promise<T>((ok, nao) => { r.onsuccess = () => ok(r.result); r.onerror = () => nao(r.error) })
let aberto: Promise<IDBDatabase> | null = null
const banco = () => (aberto ??= (() => {
  const r = indexedDB.open(BANCO, 1)
  r.onupgradeneeded = () => { for (const l of ['fotos', 'exercicios']) r.result.createObjectStore(l, { keyPath: 'id' }) }
  return promessa(r)
})().catch((e) => { aberto = null; throw e }))

export const listar = async (l: Loja): Promise<Midia[]> => promessa((await banco()).transaction(l).objectStore(l).getAll())
export const pegar = async (l: Loja, id: string): Promise<Midia | undefined> => promessa((await banco()).transaction(l).objectStore(l).get(id))
const escreve = async (l: Loja, f: (s: IDBObjectStore) => void) => {
  const t = (await banco()).transaction(l, 'readwrite')
  f(t.objectStore(l))
  // Só vale quando a transação fecha: é aí que falta de espaço aparece.
  await new Promise<void>((ok, nao) => { t.oncomplete = () => ok(); t.onabort = t.onerror = () => nao(t.error) })
}
export const guardar = (l: Loja, m: Midia) => escreve(l, (s) => s.put(m))
export const apagar = (l: Loja, id: string) => escreve(l, (s) => s.delete(id))
export const apagarTudo = async () => { for (const l of ['fotos', 'exercicios'] as const) await escreve(l, (s) => s.clear()) }

/** Reduz para 1400 px e grava de novo como JPEG, o que também tira o local onde a foto foi feita. */
async function reduzir(f: File): Promise<ArrayBuffer> {
  const img = await createImageBitmap(f)
  const k = Math.min(1, 1400 / Math.max(img.width, img.height))
  const c = document.createElement('canvas')
  c.width = Math.round(img.width * k)
  c.height = Math.round(img.height * k)
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
  img.close()
  const b = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/jpeg', 0.85))
  if (!b) throw new Error('imagem vazia')
  return b.arrayBuffer()
}
export const LIMITE_VIDEO = 30
/** Lança um texto pronto para a tela. */
export async function preparar(f: File, id: string, d: string): Promise<Midia> {
  if (f.type.startsWith('video/')) {
    if (f.size > LIMITE_VIDEO * 1e6) throw new Error(`Escolha um vídeo de até ${LIMITE_VIDEO} MB. Alguns segundos bastam.`)
    return { id, d, tipo: f.type, dados: await f.arrayBuffer() }
  }
  // GIF passa direto: redesenhar deixaria só o primeiro quadro.
  if (f.type === 'image/gif' && f.size < 10e6) return { id, d, tipo: f.type, dados: await f.arrayBuffer() }
  try { return { id, d, tipo: 'image/jpeg', dados: await reduzir(f) } } catch { throw new Error('Não consegui abrir esta imagem. Tente uma foto JPEG ou PNG.') }
}

/** Endereço temporário para mostrar a mídia, liberado ao sair da tela. */
export function useUrl(m: Midia | undefined | null): string {
  const [url, muda] = useState('')
  useEffect(() => {
    if (!m) { muda(''); return }
    const u = URL.createObjectURL(new Blob([m.dados], { type: m.tipo }))
    muda(u)
    return () => URL.revokeObjectURL(u)
  }, [m])
  return url
}

/** Foto de perfil: quadrada, 160 px e leve, para caber no próprio perfil. Redesenhar tira o local onde ela foi feita. */
export async function fotoDePerfil(f: File): Promise<string> {
  try {
    const img = await createImageBitmap(f)
    const lado = Math.min(img.width, img.height)
    const c = document.createElement('canvas')
    c.width = c.height = 160
    const g = c.getContext('2d')!
    g.fillStyle = '#fff'
    g.fillRect(0, 0, 160, 160)
    // Em foto de pé, o rosto costuma estar acima do meio.
    g.drawImage(img, (img.width - lado) / 2, (img.height - lado) * 0.35, lado, lado, 0, 0, 160, 160)
    img.close()
    for (const q of [0.86, 0.7, 0.5]) { const u = c.toDataURL('image/jpeg', q); if (u.length <= 24000) return u }
  } catch { /* cai no aviso abaixo */ }
  throw new Error('Não consegui abrir esta imagem. Tente uma foto JPEG ou PNG.')
}

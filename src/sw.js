const APP = 'awesome-app-__VERSAO__'
// Mude este nome quando a versão da base 3D em scripts/data.mjs mudar.
const MIDIA = 'awesome-midia-61230a8'
const LISTA = __LISTA__

// A versão nova assume logo; a página recarrega sozinha se não houver treino em andamento (src/main.tsx).
self.addEventListener('install', () => void self.skipWaiting())
self.addEventListener('install', (e) => e.waitUntil(caches.open(APP).then((c) => c.addAll(LISTA.map((u) => new Request(u, { cache: 'reload' }))))))
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  // Só apaga caches deste app: no GitHub Pages, outros projetos dividem o mesmo endereço.
  for (const n of await caches.keys()) if (/^awesome-(app|midia)-/.test(n) && n !== APP && n !== MIDIA) await caches.delete(n)
  await self.clients.claim()
})()))

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== location.origin) return
  if (e.request.mode === 'navigate' && !/\.\w+$/.test(url.pathname)) {
    e.respondWith(caches.open(APP).then((c) => c.match('./')).then((r) => r ?? fetch(e.request)))
    return
  }
  // Leitores de PDF e foto são grandes: só ficam guardados depois do primeiro uso.
  const leitor = /\/(leitor|assets)\//.test(url.pathname)
  const midia = /\/(data|gifs)\//.test(url.pathname)
  e.respondWith((async () => {
    const cache = await caches.open(midia ? MIDIA : APP)
    const guardado = await cache.match(e.request, { ignoreSearch: true, ignoreVary: true })
    if (guardado) return guardado
    const r = await fetch(e.request)
    // Sem espaço no aparelho, o exercício ainda abre: só não fica guardado.
    if ((midia || leitor) && r.status === 200) e.waitUntil(cache.put(e.request, r.clone()).catch(() => {}))
    return r
  })())
})

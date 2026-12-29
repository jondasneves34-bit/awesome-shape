// Entrega as notificações que estão na hora. Quem chama é o próprio banco (`acordar_avisos`), com uma senha que só ele conhece.
import { createClient } from 'npm:@supabase/supabase-js@2'
import * as webpush from 'npm:web-push@4.0.0'

interface Aviso { endereco: string; chave: string; segredo: string; id: number; tipo: string; titulo: string; texto: string; rota: string }
const responde = (corpo: unknown, status = 200) => new Response(JSON.stringify(corpo), { status, headers: { 'content-type': 'application/json' } })

Deno.serve(async (req) => {
  try {
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false, autoRefreshToken: false } })
    let { data: c, error } = await admin.from('avisos_chaves').select('*').single()
    if (error) throw error
    if (req.headers.get('x-senha') !== c.senha) return responde({ erro: 'senha' }, 401)
    if (!c.publica) {
      const k = webpush.generateVAPIDKeys()
      // Duas chamadas ao mesmo tempo: vale a primeira chave gravada.
      const criou = await admin.from('avisos_chaves').update({ publica: k.publicKey, privada: k.privateKey }).is('publica', null)
      if (criou.error) throw criou.error
      ;({ data: c, error } = await admin.from('avisos_chaves').select('*').single())
      if (error) throw error
    }
    const vapidDetails = { subject: 'https://awesome-shape.vercel.app', publicKey: c.publica, privateKey: c.privada }

    let enviados = 0
    const falhas: number[] = []
    for (let volta = 0; volta < 5; volta++) {
      const { data, error } = await admin.rpc('pegar_avisos')
      if (error) throw error
      const lista: Aviso[] = data ?? []
      if (!lista.length) break
      await Promise.all(lista.map(async (a) => {
        // Inscrição recém-criada às vezes volta como cancelada (410) por alguns segundos: tenta de novo antes de acreditar.
        for (const espera of [2000, 5000, 0]) {
          try {
            await webpush.sendNotification({ endpoint: a.endereco, keys: { p256dh: a.chave, auth: a.segredo } }, JSON.stringify({ titulo: a.titulo, texto: a.texto, rota: a.rota, tipo: a.tipo }), { vapidDetails, TTL: 2 * 3600, urgency: a.tipo === 'teste' ? 'high' : 'normal', timeout: 5000 })
            enviados++
            return
          } catch (e) {
            const status = (e as { statusCode?: number }).statusCode ?? 0
            const sumiu = status === 404 || status === 410
            if (sumiu && espera) { await new Promise((ok) => setTimeout(ok, espera)); continue }
            falhas.push(status)
            // O app foi desinstalado ou a permissão caiu. Quem se registrou agora há pouco ganha outra chance no próximo aviso.
            if (sumiu) await admin.from('aparelhos').delete().eq('endereco', a.endereco).lt('visto_em', new Date(Date.now() - 6e5).toISOString())
            else console.error('envio', status, (e as Error).message)
            return
          }
        }
      }))
    }
    return responde({ enviados, falhas })
  } catch (e) {
    console.error(e)
    return responde({ erro: 'falhou' }, 500)
  }
})

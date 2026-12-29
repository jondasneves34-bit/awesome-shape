// Escolhe ou troca o usuário e, na primeira vez, cria a senha. Roda no servidor porque mexe no login.
// O login do Supabase pede um e-mail: aqui ele é montado a partir do usuário e nunca recebe mensagem.
import { createClient } from 'npm:@supabase/supabase-js@2'

const CABECALHOS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type', 'access-control-allow-methods': 'POST, OPTIONS' }
const responde = (corpo: unknown, status = 200) => new Response(JSON.stringify(corpo), { status, headers: { ...CABECALHOS, 'content-type': 'application/json' } })
// Igual a `emailDe`, em src/lib/amigos.ts.
const emailDe = (usuario: string) => `${usuario}@usuario.awesome-shape.invalid`

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CABECALHOS })
  try {
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false, autoRefreshToken: false } })
    const { data: { user } } = await admin.auth.getUser((req.headers.get('authorization') ?? '').replace(/^Bearer /i, ''))
    if (!user) return responde({ erro: 'sem_sessao' }, 401)
    const corpo = await req.json()
    const usuario = String(corpo.usuario ?? '').trim().toLowerCase()
    const apelido = String(corpo.apelido ?? '').trim()
    const senha = corpo.senha === undefined ? undefined : String(corpo.senha)
    if (!/^[a-z0-9_]+(\.[a-z0-9_]+)*$/.test(usuario) || usuario.length < 3 || usuario.length > 20) return responde({ erro: 'usuario_invalido' }, 400)
    if (senha !== undefined && (senha.length < 8 || senha.length > 72)) return responde({ erro: 'senha_curta' }, 400)

    const { data: antes, error: falha } = await admin.from('perfis').select('usuario').eq('id', user.id).maybeSingle()
    if (falha) throw falha
    // Quem já tem usuário troca a senha pelo próprio login, não por aqui.
    if (antes?.usuario ? senha !== undefined : senha === undefined) return responde({ erro: 'pedido_invalido' }, 400)

    // O banco garante que o usuário é único, mesmo com dois pedidos ao mesmo tempo.
    const { error } = antes ? await admin.from('perfis').update({ usuario }).eq('id', user.id) : await admin.from('perfis').insert({ id: user.id, apelido, usuario })
    if (error?.code === '23505') return responde({ erro: 'usuario_em_uso' }, 409)
    if (error?.code === '23514') return responde({ erro: 'usuario_invalido' }, 400)
    if (error) throw error

    const login = await admin.auth.admin.updateUserById(user.id, { email: emailDe(usuario), email_confirm: true, ...(senha !== undefined && { password: senha }) })
    if (login.error) {
      // Sem login, o usuário volta a ficar livre.
      await (antes ? admin.from('perfis').update({ usuario: antes.usuario }).eq('id', user.id) : admin.from('perfis').delete().eq('id', user.id))
      return login.error.code === 'weak_password' ? responde({ erro: 'senha_curta' }, 400) : Promise.reject(login.error)
    }
    return responde({ usuario })
  } catch (e) {
    console.error(e)
    return responde({ erro: 'falhou' }, 500)
  }
})

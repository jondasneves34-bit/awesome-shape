import { PGlite } from '@electric-sql/pglite'
import { readdirSync, readFileSync } from 'node:fs'
import { beforeAll, expect, test } from 'vitest'

// As regras de acesso num Postgres de verdade, sem servidor. Do Supabase, só o mínimo que as migrações usam.
const db = new PGlite()
const [ANA, BIA, CAIO, DUDA, EVA] = [1, 2, 3, 4, 5].map((n) => `00000000-0000-4000-8000-00000000000${n}`)
type Linha = Record<string, unknown>
/** Roda como a pessoa, com as permissões que o app tem. */
async function como(quem: string | null, sql: string, p: unknown[] = []): Promise<Linha[]> {
  return db.transaction(async (t) => {
    await t.query(`select set_config('teste.uid', $1, true)`, [quem ?? ''])
    await t.exec(`set local role ${quem ? 'authenticated' : 'anon'}`)
    return (await t.query<Linha>(sql, p)).rows
  })
}
const amigos = (a: string, b: string) => db.query('insert into public.amizades (de, para, aceita) values ($1, $2, true)', [a, b])
const mostrar = (q: string, kg: number) => como(q, 'insert into public.numeros (id, dados) values ($1, $2)', [q, { kg }])
const visiveis = async (q: string) => (await como(q, 'select id from public.numeros order by id')).map((x) => x.id)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const grupos = async (q: string): Promise<any[]> => (await como(q, 'select public.meus_grupos() g'))[0].g as any[]

beforeAll(async () => {
  await db.exec(`create role anon; create role authenticated; create role service_role; create schema auth; create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('teste.uid', true), '')::uuid $$;
    grant usage on schema auth, public to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;
    alter default privileges in schema public grant all on tables to anon, authenticated;`)
  for (const f of readdirSync('supabase/migrations').sort()) await db.exec(readFileSync(`supabase/migrations/${f}`, 'utf8'))
  for (const [id, nome] of [[ANA, 'Ana'], [BIA, 'Bia'], [CAIO, 'Caio'], [DUDA, 'Duda'], [EVA, 'Eva']]) {
    await db.query('insert into auth.users values ($1)', [id])
    await como(id, 'insert into public.perfis (apelido) values ($1)', [nome])
  }
  // Ana conhece Bia e Caio. Bia e Caio não se conhecem. Duda só pediu amizade a Ana.
  await amigos(ANA, BIA)
  await amigos(CAIO, ANA)
  await db.query('insert into public.amizades (de, para) values ($1, $2)', [DUDA, ANA])
}, 30000)

test('conta: usuário único, busca, convite e o que cada um vê', async () => {
  const usuario = (id: string, u: string) => db.query('update public.perfis set usuario = $2 where id = $1', [id, u])
  await usuario(ANA, 'ana.forte'); await usuario(BIA, 'bia'); await usuario(CAIO, 'bianca_c')
  await expect(usuario(DUDA, 'bia')).rejects.toThrow(/unique/)
  for (const u of ['ab', 'Bia', 'a b', '.bia', 'bia..x', 'admin', 'x'.repeat(21)]) await expect(usuario(DUDA, u), u).rejects.toThrow(/check constraint/)
  // O app não troca o usuário sozinho: só a função que cria o login.
  await expect(como(DUDA, `update public.perfis set usuario = 'duda'`)).rejects.toThrow(/permission denied/)

  const busca = async (q: string, t: string) => (await como(q, 'select public.buscar_pessoas($1) r', [t]))[0].r as Linha[]
  expect((await busca(EVA, '@BIA')).map((x) => [x.usuario, x.relacao])).toEqual([['bia', null], ['bianca_c', null]])
  expect(Object.keys((await busca(EVA, 'bia'))[0]).sort()).toEqual(['apelido', 'id', 'relacao', 'usuario', 'visual'])
  expect((await busca(ANA, 'bia'))[0].relacao).toBe('amigos')
  expect(await busca(EVA, 'b')).toEqual([])
  expect(await busca(EVA, '%%')).toEqual([])
  // Sem usuário, não aparece. Quem saiu da busca só é achado pelo link.
  expect(await busca(EVA, 'duda')).toEqual([])
  await como(BIA, 'update public.perfis set na_busca = false where id = $1', [BIA])
  expect((await busca(EVA, 'bia')).map((x) => x.usuario)).toEqual(['bianca_c'])
  const ve = async (q: string, c: string) => (await como(q, 'select public.ver_pessoa($1) r', [c]))[0].r as Linha | null
  expect(await ve(EVA, '@Bia')).toMatchObject({ apelido: 'Bia', relacao: null })
  expect(await ve(BIA, '@bia')).toMatchObject({ relacao: 'eu' })
  expect(await ve(EVA, '@ninguem')).toBeNull()

  const pede = (q: string, c: string) => como(q, 'select public.pedir_amizade($1) r', [c]).then((r) => r[0].r)
  expect(await pede(EVA, '@bia')).toBe('pedido')
  expect(await ve(EVA, '@bia')).toMatchObject({ relacao: 'enviado' })
  expect(await ve(BIA, (await db.query<{ codigo: string }>('select codigo from public.perfis where id = $1', [EVA])).rows[0].codigo)).toMatchObject({ relacao: 'recebido' })
  expect((await como(BIA, 'select public.pendencias() n'))[0].n).toBe(1)
  await expect(pede(BIA, '@bia')).rejects.toThrow('codigo_proprio')
  await expect(pede(BIA, '@ninguem')).rejects.toThrow('codigo_errado')
  await db.query('delete from public.amizades where de = $1', [EVA])

  const foto = (x: string) => como(ANA, 'update public.perfis set foto = $2 where id = $1', [ANA, x])
  await foto('data:image/jpeg;base64,/9j/4AAQ==')
  for (const x of ['https://x.com/a.jpg', 'data:image/svg+xml;base64,AAAA', `data:image/jpeg;base64,${'A'.repeat(24000)}`]) await expect(foto(x)).rejects.toThrow(/check constraint/)
  for (const f of [`buscar_pessoas('bia')`, `ver_pessoa('@bia')`, 'pendencias()']) await expect(como(null, `select public.${f}`)).rejects.toThrow(/permission denied/)
  for (const f of [`quem_e('@bia')`, 'cartao(p) from public.perfis p']) await expect(como(ANA, `select public.${f}`)).rejects.toThrow(/permission denied/)
})

test('números: só entre amigos aceitos, só para quem também mostra, e cada um mexe nos seus', async () => {
  await mostrar(BIA, 100)
  await mostrar(CAIO, 200)
  await mostrar(DUDA, 300)
  expect(await visiveis(ANA)).toEqual([])
  await mostrar(ANA, 50)
  expect(await visiveis(ANA)).toEqual([ANA, BIA, CAIO])
  expect(await visiveis(BIA)).toEqual([ANA, BIA])
  expect(await visiveis(DUDA)).toEqual([DUDA])
  await expect(como(null, 'select * from public.numeros')).rejects.toThrow(/permission denied/)
  await expect(como(EVA, 'insert into public.numeros (id, dados) values ($1, $2)', [ANA, {}])).rejects.toThrow(/row-level security/)
  await como(BIA, `update public.numeros set dados = '{"kg":9}' where id = $1`, [ANA])
  await como(BIA, 'delete from public.numeros where id = $1', [ANA])
  expect((await como(ANA, 'select dados from public.numeros where id = $1', [ANA]))[0].dados).toEqual({ kg: 50 })
  await expect(como(EVA, 'insert into public.numeros (dados) values ($1)', [{ x: Array.from({ length: 4000 }, Math.random) }])).rejects.toThrow(/check constraint/)
  // O mesmo comando que o app usa para atualizar.
  await como(ANA, 'insert into public.numeros (id, dados) values ($1, $2) on conflict (id) do update set id = excluded.id, dados = excluded.dados', [ANA, { kg: 60 }])
})

test('placar: convite, aceite, quem vê o quê e saída', async () => {
  const criar = (q: string, ids: string[]) => como(q, 'select public.criar_grupo($1, $2) id', ['Os três', ids])
  await expect(criar(ANA, [BIA, BIA])).rejects.toThrow('grupo_pequeno')
  await expect(criar(ANA, [BIA, ANA])).rejects.toThrow('grupo_pequeno')
  await expect(criar(ANA, [BIA, DUDA])).rejects.toThrow('nao_e_amigo')
  expect(await grupos(ANA)).toEqual([])
  const id = (await criar(ANA, [BIA, CAIO]))[0].id as string

  expect((await grupos(BIA))[0]).toMatchObject({ nome: 'Os três', aceito: false, convidado_por: 'Ana', total: 1, membros: [] })
  await expect(como(BIA, 'select public.convidar_grupo($1, $2)', [id, ANA])).rejects.toThrow('fora_do_grupo')
  await expect(como(EVA, 'select public.responder_grupo($1, true)', [id])).rejects.toThrow('fora_do_grupo')
  for (const q of [BIA, CAIO]) await como(q, 'select public.responder_grupo($1, true)', [id])

  // Bia e Caio não são amigos: no grupo se veem, fora dele não.
  const doCaio = (await grupos(BIA))[0].membros.find((m: Linha) => m.id === CAIO)
  expect(doCaio).toMatchObject({ apelido: 'Caio', numeros: { kg: 200 } })
  expect(doCaio.codigo).toBeUndefined()
  expect(await como(BIA, 'select id from public.perfis where id = $1', [CAIO])).toEqual([])
  expect(await grupos(EVA)).toEqual([])
  for (const t of ['grupos', 'membros']) await expect(como(ANA, `select * from public.${t}`)).rejects.toThrow(/permission denied/)
  await expect(como(null, 'select public.meus_grupos()')).rejects.toThrow(/permission denied/)

  // Quem para de mostrar também deixa de ver.
  await como(BIA, 'delete from public.numeros where id = $1', [BIA])
  expect((await grupos(BIA))[0].membros.map((m: Linha) => m.numeros)).toEqual([null, null, null])

  await como(BIA, 'select public.responder_grupo($1, false)', [id])
  await como(CAIO, 'select public.apagar_conta()')
  expect((await grupos(ANA))[0].membros.map((m: Linha) => m.apelido)).toEqual(['Ana'])
  await como(ANA, 'select public.apagar_conta()')
  expect((await db.query('select * from public.grupos')).rows).toEqual([])
})

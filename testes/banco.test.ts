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
    alter default privileges in schema public grant all on tables to anon, authenticated;
    create schema net; create table net.chamadas (senha text);
    create function net.http_post(url text, body jsonb, headers jsonb, timeout_milliseconds integer) returns bigint language sql as $$ insert into net.chamadas values (headers->>'x-senha') returning 1::bigint $$;
    create schema cron; create table cron.job_run_details (end_time timestamptz); create table cron.tarefas (nome text, comando text);
    create function cron.schedule(nome text, quando text, comando text) returns bigint language sql as $$ insert into cron.tarefas values (nome, comando) returning 1::bigint $$;`)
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

test('cópia do histórico: só a dona lê, e gravar por cima do que não leu é recusado', async () => {
  const guarda = (q: string | null, d: string | null, lida: number) => como(q, 'select public.guardar_copia($1, $2) v', [d, lida]).then((r) => r[0].v)
  const le = (q: string) => como(q, 'select id, dados, versao from public.copias')
  expect(await guarda(ANA, 'um', 0)).toBe(1)
  await expect(guarda(ANA, 'dois', 0)).rejects.toThrow('copia_mudou')
  expect(await guarda(ANA, 'dois', 1)).toBe(2)
  await expect(guarda(ANA, 'tres', 1)).rejects.toThrow('copia_mudou')
  expect(await le(ANA)).toEqual([{ id: ANA, dados: 'dois', versao: 2 }])
  // Bia é amiga de Ana e mesmo assim não vê.
  expect(await le(BIA)).toEqual([])
  for (const sql of [`update public.copias set dados = 'x'`, `insert into public.copias (id) values ('${BIA}')`, 'delete from public.copias']) await expect(como(BIA, sql)).rejects.toThrow(/permission denied/)
  await expect(guarda(null, 'x', 0)).rejects.toThrow(/permission denied/)
  await expect(guarda(ANA, 'x'.repeat(4000001), 2)).rejects.toThrow('copia_grande')
  // Desligar apaga o conteúdo e avisa os outros aparelhos pela versão.
  expect(await guarda(ANA, null, 2)).toBe(3)
  expect((await le(ANA))[0].dados).toBeNull()
})

test('notificações: aparelho, agenda, novidades de amigos e entrega sem repetir', async () => {
  const CH = 'B'.repeat(87), SE = 'a'.repeat(22)
  const registra = (q: string, x: string, amigos = true, fuso = 'America/Sao_Paulo') => como(q, 'select public.registrar_aparelho($1, $2, $3, $4, $5)', [x.startsWith('http') ? x : `https://fcm.googleapis.com/fcm/send/${x}`, CH, SE, fuso, amigos])
  const entrega = () => db.query<Linha>('select * from public.pegar_avisos()').then((r) => r.rows)
  const agenda = (q: string, l: object[]) => como(q, 'select public.agendar_avisos($1)', [JSON.stringify(l)])
  const aviso = (x: object = {}) => ({ tipo: 'treino', dia: null, quando: new Date(Date.now() + 60000).toISOString(), titulo: 'Oi', texto: 'Bora', rota: '/comecar', ...x })
  const passa = (min: number) => db.query(`update public.avisos set quando = quando - make_interval(mins => $1) where enviado_em is null`, [min])

  // O servidor nunca chama um endereço que não seja de notificação.
  for (const x of ['https://exemplo.com/x', 'http://fcm.googleapis.com/x', 'https://fcm.googleapis.com.mal.com/x', 'https://mal.com/web.push.apple.com/', 'https://127.0.0.1/']) await expect(registra(DUDA, x), x).rejects.toThrow(/check constraint/)
  await registra(DUDA, 'https://web.push.apple.com/abc')
  await como(DUDA, `select public.esquecer_aparelho('https://web.push.apple.com/abc')`)
  await expect(registra(DUDA, 'd', true, 'Marte/Base')).rejects.toThrow(/time zone/)

  // Sem aparelho, a agenda não fica guardada.
  await agenda(ANA, [aviso()])
  expect((await db.query('select * from public.avisos where pessoa = $1', [ANA])).rows).toEqual([])
  await registra(ANA, 'ana')
  await registra(ANA, 'ana')
  expect((await entrega()).map((x) => [x.tipo, x.endereco])).toEqual([['teste', 'https://fcm.googleapis.com/fcm/send/ana']])
  expect((await db.query('select senha from net.chamadas')).rows.length).toBeGreaterThan(0)

  // Refazer a agenda troca a anterior.
  await agenda(ANA, [aviso({ titulo: 'Velho' })])
  await agenda(ANA, [aviso({ titulo: 'Novo' }), aviso({ titulo: 'Falso', tipo: 'amigos' }), aviso({ titulo: 'Longe', quando: '2099-01-01' })])
  expect(await entrega()).toEqual([])
  await passa(2)
  expect((await entrega()).map((x) => x.titulo)).toEqual(['Novo'])
  expect(await entrega()).toEqual([])
  await expect(agenda(ANA, [aviso({ rota: 'https://mal.com' })])).rejects.toThrow(/check constraint/)
  await expect(agenda(ANA, Array.from({ length: 41 }, () => aviso()))).rejects.toThrow('lista_invalida')

  // Já treinou naquele dia, ou o servidor ficou parado: não entrega.
  await como(ANA, `update public.perfis set treinou_em = '2026-12-30' where id = $1`, [ANA])
  await agenda(ANA, [aviso({ dia: '2026-12-30', titulo: 'Feito' }), aviso({ dia: '2026-12-31', titulo: 'Falta' })])
  await passa(2)
  expect((await entrega()).map((x) => x.titulo)).toEqual(['Falta'])
  await agenda(ANA, [aviso()])
  await passa(300)
  expect(await entrega()).toEqual([])

  // Novidade de amigo: uma por dia da mesma pessoa, entre 8 h e 22 h, só para quem quer.
  const fila = (q: string) => db.query<Linha>(`select titulo, extract(hour from quando at time zone 'America/Sao_Paulo')::int h from public.avisos where pessoa = $1 and tipo = 'amigos' order by id`, [q]).then((r) => r.rows)
  const pede = () => como(EVA, 'select public.pedir_amizade($1)', ['@ana.forte'])
  await pede()
  await db.query('delete from public.amizades where de = $1', [EVA])
  await pede()
  expect((await fila(ANA)).map((x) => x.titulo)).toEqual(['Eva quer treinar com você'])
  for (const x of await fila(ANA)) { expect(x.h).toBeGreaterThanOrEqual(8); expect(x.h).toBeLessThan(22) }
  await registra(EVA, 'eva')
  await como(ANA, 'update public.amizades set aceita = true where de = $1', [EVA])
  expect((await fila(EVA)).map((x) => x.titulo)).toEqual(['Ana aceitou seu pedido'])
  await registra(EVA, 'eva', false)
  await como(ANA, `select public.enviar_treino($1, 'Peito', 'azul', '[]')`, [EVA])
  expect(await fila(EVA)).toHaveLength(1)
  await como(EVA, `select public.enviar_treino($1, 'Peito', 'azul', '[]')`, [ANA])
  expect((await fila(ANA)).map((x) => x.titulo)).toContain('Eva mandou um treino para você')

  // O aparelho que troca de conta deixa de receber os avisos da anterior.
  await registra(EVA, 'ana')
  expect((await db.query<Linha>(`select pessoa from public.aparelhos where endereco like '%/ana'`)).rows).toEqual([{ pessoa: EVA }])
  for (const t of ['aparelhos', 'avisos', 'avisos_chaves']) await expect(como(ANA, `select * from public.${t}`)).rejects.toThrow(/permission denied/)
  for (const f of ['pegar_avisos()', 'acordar_avisos()', `avisar('${ANA}', '${EVA}', 'a', 'b')`, 'limpar_avisos()']) await expect(como(ANA, `select public.${f}`)).rejects.toThrow(/permission denied/)
  await expect(como(null, 'select public.chave_avisos()')).rejects.toThrow(/permission denied/)
  // Os comandos agendados existem e rodam.
  for (const { comando } of (await db.query<{ comando: string }>('select comando from cron.tarefas')).rows) await db.exec(comando)
  await db.query('delete from public.amizades where $1 in (de, para)', [EVA])
  await db.query('delete from public.treinos')
  await db.query('update public.perfis set treinou_em = null')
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

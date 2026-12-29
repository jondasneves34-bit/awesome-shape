-- Amigos: perfil opcional com apelido e código, pedidos de amizade e treinos enviados.
-- Peso, dores, saúde e histórico não têm lugar aqui de propósito: ficam só no celular.

create table public.perfis (
  id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  apelido text not null check (apelido = btrim(apelido) and char_length(apelido) between 2 and 24 and apelido !~ '[[:cntrl:]]'),
  -- 10 caracteres sem 0 e 1, que se confundem com letras. É o que a pessoa passa aos amigos.
  codigo text not null unique default translate(upper(substr(md5(gen_random_uuid()::text), 1, 10)), '01', 'XY'),
  sequencia integer not null default 0 check (sequencia between 0 and 36500),
  recorde integer not null default 0 check (recorde between 0 and 36500),
  -- Último dia em que a sequência ainda vale sem um treino novo.
  vale_ate date,
  treinou_em date,
  criado_em timestamptz not null default now()
);

create table public.amizades (
  de uuid not null references public.perfis (id) on delete cascade,
  para uuid not null references public.perfis (id) on delete cascade,
  aceita boolean not null default false,
  criada_em timestamptz not null default now(),
  primary key (de, para),
  check (de <> para)
);
-- Um par só tem uma amizade, não importa quem pediu.
create unique index amizades_par on public.amizades (least(de, para), greatest(de, para));
create index amizades_para on public.amizades (para);

create table public.treinos (
  id uuid primary key default gen_random_uuid(),
  de uuid not null references public.perfis (id) on delete cascade,
  para uuid not null references public.perfis (id) on delete cascade,
  nome text not null check (char_length(nome) between 1 and 40),
  cor text not null check (cor in ('vermelha', 'azul', 'amarela', 'verde', 'branca')),
  itens jsonb not null check (jsonb_typeof(itens) = 'array' and pg_column_size(itens) < 8000),
  criado_em timestamptz not null default now()
);
create index treinos_para on public.treinos (para);
create index treinos_de on public.treinos (de);

alter table public.perfis enable row level security;
alter table public.amizades enable row level security;
alter table public.treinos enable row level security;

-- Nada é aberto a quem não tem perfil, e cada permissão é dada uma a uma.
revoke all on public.perfis, public.amizades, public.treinos from anon, authenticated;
grant select, insert (apelido), update (apelido, sequencia, recorde, vale_ate, treinou_em) on public.perfis to authenticated;
grant select, update (aceita), delete on public.amizades to authenticated;
grant select, delete on public.treinos to authenticated;

-- Vejo meu perfil, o dos amigos e o de quem me fez um pedido. Quem pede não vê nada até o outro aceitar.
create policy "ver perfis" on public.perfis for select to authenticated using (
  id = (select auth.uid()) or exists (
    select 1 from public.amizades a
    where (a.de = perfis.id and a.para = (select auth.uid())) or (a.para = perfis.id and a.de = (select auth.uid()) and a.aceita)
  )
);
create policy "criar o meu perfil" on public.perfis for insert to authenticated with check (id = (select auth.uid()));
create policy "mudar o meu perfil" on public.perfis for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "ver minhas amizades" on public.amizades for select to authenticated using ((select auth.uid()) in (de, para));
create policy "aceitar pedido feito a mim" on public.amizades for update to authenticated using (para = (select auth.uid())) with check (para = (select auth.uid()) and aceita);
create policy "desfazer ou recusar" on public.amizades for delete to authenticated using ((select auth.uid()) in (de, para));

create policy "ver treinos meus" on public.treinos for select to authenticated using ((select auth.uid()) in (de, para));
create policy "apagar treino recebido" on public.treinos for delete to authenticated using (para = (select auth.uid()));

-- As funções abaixo passam por cima das regras acima, por isso conferem tudo sozinhas.

/* Pede amizade pelo código. Se o outro já tinha pedido, aceita na hora. */
create function public.pedir_amizade(codigo_amigo text) returns text language plpgsql security definer set search_path = '' as $$
declare
  eu uuid := auth.uid();
  outro uuid;
begin
  if not exists (select 1 from public.perfis where id = eu) then raise exception 'sem_perfil'; end if;
  select id into outro from public.perfis where codigo = upper(regexp_replace(codigo_amigo, '[^0-9A-Za-z]', '', 'g'));
  if outro is null then raise exception 'codigo_errado'; end if;
  if outro = eu then raise exception 'codigo_proprio'; end if;
  update public.amizades set aceita = true where de = outro and para = eu;
  if found then return 'amigos'; end if;
  if exists (select 1 from public.amizades where de = eu and para = outro) then return 'pedido'; end if;
  if (select count(*) from public.amizades where de = eu and not aceita) >= 20 then raise exception 'pedidos_demais'; end if;
  insert into public.amizades (de, para) values (eu, outro) on conflict do nothing;
  return 'pedido';
end $$;

/* Envia um treino a um amigo que já aceitou. */
create function public.enviar_treino(amigo uuid, nome text, cor text, itens jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare
  eu uuid := auth.uid();
begin
  if not exists (select 1 from public.amizades a where a.aceita and ((a.de = eu and a.para = amigo) or (a.de = amigo and a.para = eu))) then raise exception 'nao_e_amigo'; end if;
  if (select count(*) from public.treinos t where t.de = eu and t.para = amigo) >= 10 then raise exception 'treinos_demais'; end if;
  insert into public.treinos (de, para, nome, cor, itens) values (eu, amigo, enviar_treino.nome, enviar_treino.cor, enviar_treino.itens);
end $$;

/* Apaga a conta de quem chama. Perfil, amizades e treinos vão junto. */
create function public.apagar_conta() returns void language sql security definer set search_path = '' as $$
  delete from auth.users where id = auth.uid();
$$;

revoke execute on function public.pedir_amizade(text), public.enviar_treino(uuid, text, text, jsonb), public.apagar_conta() from public, anon;
grant execute on function public.pedir_amizade(text), public.enviar_treino(uuid, text, text, jsonb), public.apagar_conta() to authenticated;

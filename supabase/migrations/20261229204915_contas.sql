-- Conta com usuário único e senha, busca por nome, convite por link e aparência do perfil.
-- O usuário só é gravado pela função `conta`, que cria o login junto. O app não consegue mudar sozinho.

alter table public.perfis
  add column usuario text unique check (char_length(usuario) between 3 and 20 and usuario ~ '^[a-z0-9_]+([.][a-z0-9_]+)*$' and usuario not in ('admin', 'suporte', 'ajuda', 'awesomeshape', 'awesome_shape', 'awesome.shape')),
  -- Um dos visuais prontos do app, em public/perfis. Vazio até a pessoa escolher.
  add column visual smallint check (visual between 0 and 11),
  -- Foto reduzida, dentro do próprio perfil: segue as mesmas regras de acesso, sem endereço público.
  add column foto text check (char_length(foto) <= 24000 and foto ~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+=*$'),
  add column na_busca boolean not null default true;
grant update (visual, foto, na_busca) on public.perfis to authenticated;
grant select, insert, update, delete on public.perfis to service_role;

/* O que qualquer pessoa com conta pode ver de outra antes da amizade. Foto, sequência e código ficam de fora. */
create function public.cartao(p public.perfis) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', p.id, 'apelido', p.apelido, 'usuario', p.usuario, 'visual', p.visual, 'relacao', case
    when p.id = auth.uid() then 'eu'
    else (select case when a.aceita then 'amigos' when a.de = p.id then 'recebido' else 'enviado' end
      from public.amizades a where (a.de = p.id and a.para = auth.uid()) or (a.para = p.id and a.de = auth.uid()))
  end);
$$;

/* Busca pelo começo do usuário ou do nome. Só para quem tem perfil. */
create function public.buscar_pessoas(termo text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  t text := lower(btrim(ltrim(btrim(termo), '@')));
begin
  if not exists (select 1 from public.perfis where id = auth.uid()) then raise exception 'sem_perfil'; end if;
  if char_length(t) < 2 then return '[]'::jsonb; end if;
  return (select coalesce(jsonb_agg(public.cartao(x)), '[]'::jsonb) from (
    select p.* from public.perfis p
    where p.usuario is not null and p.na_busca and p.id <> auth.uid() and (starts_with(p.usuario, t) or starts_with(lower(p.apelido), t))
    order by p.usuario = t desc, starts_with(p.usuario, t) desc, p.usuario limit 10
  ) x);
end $$;

/* Quem é o dono do convite: "@usuario" ou o código antigo. Vale também para quem não aparece na busca. */
create function public.quem_e(chave text) returns uuid language sql stable security definer set search_path = '' as $$
  select id from public.perfis where case
    when starts_with(btrim(chave), '@') then usuario = lower(ltrim(btrim(chave), '@'))
    else codigo = upper(regexp_replace(chave, '[^0-9A-Za-z]', '', 'g')) end;
$$;
create function public.ver_pessoa(chave text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.perfis where id = auth.uid()) then raise exception 'sem_perfil'; end if;
  return (select public.cartao(p) from public.perfis p where p.id = public.quem_e(chave));
end $$;

/* Mesma função de antes. Agora aceita também "@usuario". */
create or replace function public.pedir_amizade(codigo_amigo text) returns text language plpgsql security definer set search_path = '' as $$
declare
  eu uuid := auth.uid();
  outro uuid := public.quem_e(codigo_amigo);
begin
  if not exists (select 1 from public.perfis where id = eu) then raise exception 'sem_perfil'; end if;
  if outro is null then raise exception 'codigo_errado'; end if;
  if outro = eu then raise exception 'codigo_proprio'; end if;
  update public.amizades set aceita = true where de = outro and para = eu;
  if found then return 'amigos'; end if;
  if exists (select 1 from public.amizades where de = eu and para = outro and aceita) then return 'amigos'; end if;
  if exists (select 1 from public.amizades where de = eu and para = outro) then return 'pedido'; end if;
  if (select count(*) from public.amizades where de = eu and not aceita) >= 20 then raise exception 'pedidos_demais'; end if;
  insert into public.amizades (de, para) values (eu, outro) on conflict do nothing;
  return 'pedido';
end $$;

/* Quantas coisas esperam resposta: pedidos, treinos recebidos e convites de grupo. */
create function public.pendencias() returns integer language sql stable security definer set search_path = '' as $$
  select ((select count(*) from public.amizades where para = auth.uid() and not aceita)
    + (select count(*) from public.treinos where para = auth.uid())
    + (select count(*) from public.membros where pessoa = auth.uid() and not aceito))::integer;
$$;

/* Igual à de antes, com usuário, visual e foto de cada membro. */
create or replace function public.meus_grupos() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', g.id, 'nome', g.nome, 'aceito', eu.aceito,
    'convidado_por', (select p.apelido from public.perfis p where p.id = eu.convidado_por),
    'total', (select count(*) from public.membros m where m.grupo = g.id and m.aceito),
    'pendentes', case when eu.aceito then (select count(*) from public.membros m where m.grupo = g.id and not m.aceito) else 0 end,
    'membros', case when eu.aceito then (
      select jsonb_agg(jsonb_build_object('id', p.id, 'apelido', p.apelido, 'usuario', p.usuario, 'visual', p.visual, 'foto', p.foto, 'sequencia', p.sequencia, 'recorde', p.recorde, 'vale_ate', p.vale_ate, 'treinou_em', p.treinou_em,
        'numeros', case when p.id = auth.uid() or public.eu_comparo() then n.dados end))
      from public.membros m join public.perfis p on p.id = m.pessoa left join public.numeros n on n.id = p.id
      where m.grupo = g.id and m.aceito
    ) else '[]'::jsonb end
  ) order by g.criado_em), '[]'::jsonb)
  from public.membros eu join public.grupos g on g.id = eu.grupo
  where eu.pessoa = auth.uid();
$$;

revoke execute on function public.cartao(public.perfis), public.quem_e(text), public.buscar_pessoas(text), public.ver_pessoa(text), public.pendencias() from public, anon, authenticated;
grant execute on function public.buscar_pessoas(text), public.ver_pessoa(text), public.pendencias() to authenticated;

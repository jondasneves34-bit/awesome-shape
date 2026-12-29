-- Comparar números e placar em grupo. As duas coisas são opcionais.
-- Peso do corpo, dores e saúde continuam sem lugar aqui.

/* Resumo que a pessoa escolheu mostrar. Sem linha aqui, ela não compara nada. */
create table public.numeros (
  id uuid primary key default auth.uid() references public.perfis (id) on delete cascade,
  dados jsonb not null check (jsonb_typeof(dados) = 'object' and pg_column_size(dados) < 8000)
);
create table public.grupos (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (nome = btrim(nome) and char_length(nome) between 2 and 30 and nome !~ '[[:cntrl:]]'),
  criado_em timestamptz not null default now()
);
create table public.membros (
  grupo uuid not null references public.grupos (id) on delete cascade,
  pessoa uuid not null references public.perfis (id) on delete cascade,
  convidado_por uuid references public.perfis (id) on delete set null,
  aceito boolean not null default false,
  primary key (grupo, pessoa)
);
create index membros_pessoa on public.membros (pessoa);
create index membros_convidado_por on public.membros (convidado_por);

alter table public.numeros enable row level security;
alter table public.grupos enable row level security;
alter table public.membros enable row level security;
revoke all on public.numeros, public.grupos, public.membros from anon, authenticated;
-- Grupos e membros só são alcançados pelas funções abaixo.
grant select, insert (id, dados), update (id, dados), delete on public.numeros to authenticated;

/* Só vê os números dos outros quem também mostra os seus. Função à parte porque a regra não pode consultar a própria tabela. */
create function public.eu_comparo() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.numeros where id = auth.uid());
$$;

create policy "ver numeros de amigos" on public.numeros for select to authenticated using (
  id = (select auth.uid()) or ((select public.eu_comparo()) and exists (
    select 1 from public.amizades a
    where a.aceita and ((a.de = numeros.id and a.para = (select auth.uid())) or (a.para = numeros.id and a.de = (select auth.uid())))
  ))
);
create policy "mostrar os meus numeros" on public.numeros for insert to authenticated with check (id = (select auth.uid()));
create policy "atualizar os meus numeros" on public.numeros for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "parar de mostrar" on public.numeros for delete to authenticated using (id = (select auth.uid()));

/* Grupo sem ninguém que aceitou some, também quando a última pessoa apaga a conta. */
create function public.limpar_grupo() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.grupos g where g.id = old.grupo and not exists (select 1 from public.membros m where m.grupo = g.id and m.aceito);
  return null;
end $$;
create trigger limpar_grupo after delete on public.membros for each row execute function public.limpar_grupo();

-- As funções abaixo passam por cima das regras, por isso conferem tudo sozinhas.

/* Quem está no grupo chama um amigo seu. Entrar depende da resposta dele. */
create function public.convidar_grupo(grupo uuid, amigo uuid) returns void language plpgsql security definer set search_path = '' as $$
declare
  eu uuid := auth.uid();
begin
  if not exists (select 1 from public.membros m where m.grupo = convidar_grupo.grupo and m.pessoa = eu and m.aceito) then raise exception 'fora_do_grupo'; end if;
  if not exists (select 1 from public.amizades a where a.aceita and ((a.de = eu and a.para = amigo) or (a.de = amigo and a.para = eu))) then raise exception 'nao_e_amigo'; end if;
  if (select count(*) from public.membros m where m.grupo = convidar_grupo.grupo) >= 20 then raise exception 'grupo_cheio'; end if;
  insert into public.membros (grupo, pessoa, convidado_por) values (convidar_grupo.grupo, amigo, eu) on conflict do nothing;
end $$;

/* Cria o placar e convida pelo menos dois amigos: com quem cria, são três. */
create function public.criar_grupo(nome text, amigos uuid[]) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  eu uuid := auth.uid();
  novo uuid;
  amigo uuid;
begin
  if not exists (select 1 from public.perfis where id = eu) then raise exception 'sem_perfil'; end if;
  if (select count(distinct x) from unnest(amigos) x where x <> eu) < 2 then raise exception 'grupo_pequeno'; end if;
  if (select count(*) from public.membros m where m.pessoa = eu and m.aceito) >= 10 then raise exception 'grupos_demais'; end if;
  insert into public.grupos (nome) values (criar_grupo.nome) returning id into novo;
  insert into public.membros (grupo, pessoa, aceito) values (novo, eu, true);
  foreach amigo in array amigos loop perform public.convidar_grupo(novo, amigo); end loop;
  return novo;
end $$;

/* Aceita o convite, ou recusa e sai. */
create function public.responder_grupo(grupo uuid, aceita boolean) returns void language plpgsql security definer set search_path = '' as $$
declare
  eu uuid := auth.uid();
begin
  if not aceita then
    delete from public.membros m where m.grupo = responder_grupo.grupo and m.pessoa = eu;
    return;
  end if;
  if (select count(*) from public.membros m where m.pessoa = eu and m.aceito) >= 10 then raise exception 'grupos_demais'; end if;
  update public.membros m set aceito = true where m.grupo = responder_grupo.grupo and m.pessoa = eu;
  if not found then raise exception 'fora_do_grupo'; end if;
end $$;

/* Meus grupos. Antes de aceitar, a pessoa vê só o nome, quem chamou e quantos são. */
create function public.meus_grupos() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', g.id, 'nome', g.nome, 'aceito', eu.aceito,
    'convidado_por', (select p.apelido from public.perfis p where p.id = eu.convidado_por),
    'total', (select count(*) from public.membros m where m.grupo = g.id and m.aceito),
    'pendentes', case when eu.aceito then (select count(*) from public.membros m where m.grupo = g.id and not m.aceito) else 0 end,
    'membros', case when eu.aceito then (
      select jsonb_agg(jsonb_build_object('id', p.id, 'apelido', p.apelido, 'sequencia', p.sequencia, 'recorde', p.recorde, 'vale_ate', p.vale_ate, 'treinou_em', p.treinou_em,
        'numeros', case when p.id = auth.uid() or public.eu_comparo() then n.dados end))
      from public.membros m join public.perfis p on p.id = m.pessoa left join public.numeros n on n.id = p.id
      where m.grupo = g.id and m.aceito
    ) else '[]'::jsonb end
  ) order by g.criado_em), '[]'::jsonb)
  from public.membros eu join public.grupos g on g.id = eu.grupo
  where eu.pessoa = auth.uid();
$$;

revoke execute on function public.eu_comparo(), public.limpar_grupo(), public.convidar_grupo(uuid, uuid), public.criar_grupo(text, uuid[]), public.responder_grupo(uuid, boolean), public.meus_grupos() from public, anon, authenticated;
grant execute on function public.eu_comparo(), public.convidar_grupo(uuid, uuid), public.criar_grupo(text, uuid[]), public.responder_grupo(uuid, boolean), public.meus_grupos() to authenticated;

-- Histórico guardado na conta e notificações no celular.
-- Peso do corpo, dores e saúde continuam fora: o app tira antes de enviar.

/* Cópia dos treinos, uma por conta. É texto porque só o app lê. `dados` nulo quer dizer que a pessoa desligou. */
create table public.copias (
  id uuid primary key references public.perfis (id) on delete cascade,
  dados text check (octet_length(dados) <= 4000000),
  versao integer not null default 1,
  mudou_em timestamptz not null default now()
);
alter table public.copias enable row level security;
revoke all on public.copias from anon, authenticated;
grant select on public.copias to authenticated;
create policy "ver a minha copia" on public.copias for select to authenticated using (id = (select auth.uid()));

/* Só grava se ninguém gravou desde a última leitura. Senão, o app lê de novo e junta os dois lados. */
create function public.guardar_copia(novos text, lida integer) returns integer language plpgsql security definer set search_path = '' as $$
declare
  eu uuid := auth.uid();
  nova integer;
begin
  if not exists (select 1 from public.perfis where id = eu) then raise exception 'sem_perfil'; end if;
  if octet_length(novos) > 4000000 then raise exception 'copia_grande'; end if;
  if lida = 0 then
    insert into public.copias (id, dados) values (eu, novos) on conflict do nothing returning versao into nova;
  else
    update public.copias set dados = novos, versao = versao + 1, mudou_em = now() where id = eu and versao = lida returning versao into nova;
  end if;
  if nova is null then raise exception 'copia_mudou'; end if;
  return nova;
end $$;

/* Celulares que aceitaram notificação. O endereço é do serviço do navegador, e só esses servem: a função não pode ser levada a chamar outro site. */
create table public.aparelhos (
  endereco text primary key check (char_length(endereco) <= 1000 and endereco ~ '^https://(fcm[.]googleapis[.]com|jmt17[.]google[.]com|updates[.]push[.]services[.]mozilla[.]com|[a-z0-9-]+([.][a-z0-9-]+)*[.](push[.]apple[.]com|notify[.]windows[.]com))/'),
  pessoa uuid not null references public.perfis (id) on delete cascade,
  chave text not null check (chave ~ '^[A-Za-z0-9_=-]{80,100}$'),
  segredo text not null check (segredo ~ '^[A-Za-z0-9_=-]{20,30}$'),
  fuso text not null check (char_length(fuso) <= 60),
  -- Recebe as novidades de amigos. As outras escolhas ficam no app, que nem chega a marcar o aviso.
  amigos boolean not null default true,
  visto_em timestamptz not null default now()
);
create index aparelhos_pessoa on public.aparelhos (pessoa);

/* O que há para entregar. Os avisos do treino são marcados pelo app, com dias de antecedência, e refeitos a cada treino. */
create table public.avisos (
  id bigint generated always as identity primary key,
  pessoa uuid not null references public.perfis (id) on delete cascade,
  tipo text not null check (tipo in ('treino', 'sequencia', 'volta', 'semana', 'amigos', 'teste')),
  -- Se a pessoa treinar neste dia ou depois, o aviso perde o sentido.
  dia date,
  quando timestamptz not null default now(),
  titulo text not null check (char_length(titulo) between 1 and 80),
  texto text not null check (char_length(texto) between 1 and 200),
  rota text not null default '/' check (rota ~ '^/[a-z]*$'),
  -- Quem causou o aviso, para não repetir.
  de uuid,
  enviado_em timestamptz
);
create index avisos_na_fila on public.avisos (quando) where enviado_em is null;
create index avisos_pessoa on public.avisos (pessoa);

/* Chaves do envio. A função `avisos` cria as dela na primeira vez; ninguém mais lê. */
create table public.avisos_chaves (
  unica boolean primary key default true check (unica),
  senha text not null default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  funcao text not null default 'https://bctfwkoyvuponqzvzvfe.supabase.co/functions/v1/avisos',
  publica text,
  privada text
);
insert into public.avisos_chaves default values;

alter table public.aparelhos enable row level security;
alter table public.avisos enable row level security;
alter table public.avisos_chaves enable row level security;
revoke all on public.aparelhos, public.avisos, public.avisos_chaves from anon, authenticated;
grant select, insert, update, delete on public.aparelhos, public.avisos, public.avisos_chaves to service_role;

create function public.chave_avisos() returns text language sql stable security definer set search_path = '' as $$
  select publica from public.avisos_chaves;
$$;

/* Chama a função que entrega, se houver o que entregar. */
create function public.acordar_avisos() returns void language plpgsql security definer set search_path = '' as $$
declare
  c public.avisos_chaves;
begin
  select * into c from public.avisos_chaves;
  if c.publica is null or exists (select 1 from public.avisos where enviado_em is null and quando <= now()) then
    perform net.http_post(url := c.funcao, body := '{}'::jsonb, headers := jsonb_build_object('content-type', 'application/json', 'x-senha', c.senha), timeout_milliseconds := 20000);
  end if;
end $$;

/* Liga as notificações neste aparelho, ou renova o registro. A primeira vez manda um aviso de boas-vindas. */
create function public.registrar_aparelho(endereco text, chave text, segredo text, fuso text, amigos boolean) returns void language plpgsql security definer set search_path = '' as $$
declare
  eu uuid := auth.uid();
  novo boolean;
begin
  if not exists (select 1 from public.perfis where id = eu) then raise exception 'sem_perfil'; end if;
  perform now() at time zone registrar_aparelho.fuso;
  novo := not exists (select 1 from public.aparelhos a where a.endereco = registrar_aparelho.endereco and a.pessoa = eu);
  -- O aparelho que troca de conta passa a ser da conta nova.
  insert into public.aparelhos as a (endereco, pessoa, chave, segredo, fuso, amigos) values (registrar_aparelho.endereco, eu, registrar_aparelho.chave, registrar_aparelho.segredo, registrar_aparelho.fuso, registrar_aparelho.amigos)
    on conflict on constraint aparelhos_pkey do update set pessoa = excluded.pessoa, chave = excluded.chave, segredo = excluded.segredo, fuso = excluded.fuso, amigos = excluded.amigos, visto_em = now();
  delete from public.aparelhos a where a.pessoa = eu and a.endereco not in (select x.endereco from public.aparelhos x where x.pessoa = eu order by x.visto_em desc limit 5);
  if novo and not exists (select 1 from public.avisos v where v.pessoa = eu and v.tipo = 'teste' and v.quando > now() - interval '1 minute') then
    insert into public.avisos (pessoa, tipo, titulo, texto) values (eu, 'teste', 'Testando: uma, duas, três anilhas', 'Funcionou. Prometo falar pouco e só quando valer a pena.');
    perform public.acordar_avisos();
  end if;
end $$;

create function public.esquecer_aparelho(endereco text) returns void language sql security definer set search_path = '' as $$
  delete from public.aparelhos a where a.endereco = esquecer_aparelho.endereco and a.pessoa = auth.uid();
$$;

/* Troca a agenda de avisos do treino pela que o app acabou de montar. Sem aparelho registrado, não guarda nada. */
create function public.agendar_avisos(lista jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare
  eu uuid := auth.uid();
begin
  delete from public.avisos where pessoa = eu and enviado_em is null and tipo not in ('amigos', 'teste');
  if not exists (select 1 from public.aparelhos where pessoa = eu) then return; end if;
  if jsonb_typeof(lista) <> 'array' or jsonb_array_length(lista) > 40 then raise exception 'lista_invalida'; end if;
  insert into public.avisos (pessoa, tipo, dia, quando, titulo, texto, rota)
    select eu, x.tipo, x.dia, x.quando, x.titulo, x.texto, x.rota
    from jsonb_to_recordset(lista) as x(tipo text, dia date, quando timestamptz, titulo text, texto text, rota text)
    where x.tipo not in ('amigos', 'teste') and x.quando between now() and now() + interval '60 days';
end $$;

/* Põe na fila uma novidade de amigo. De noite, espera as 8 h da pessoa. Falha aqui nunca pode impedir o pedido ou o treino. */
create function public.avisar(quem uuid, causa uuid, titulo text, texto text) returns void language plpgsql security definer set search_path = '' as $$
declare
  f text;
  la timestamp;
begin
  select a.fuso into f from public.aparelhos a where a.pessoa = quem and a.amigos order by a.visto_em desc limit 1;
  if f is null then return; end if;
  -- Pedir, cancelar e pedir de novo não vira campainha.
  if exists (select 1 from public.avisos v where v.pessoa = quem and v.de = causa and v.titulo = avisar.titulo and v.quando > now() - interval '1 day') then return; end if;
  if (select count(*) from public.avisos v where v.pessoa = quem and v.tipo = 'amigos' and v.quando > now() - interval '1 day') >= 10 then return; end if;
  la := now() at time zone f;
  la := case when extract(hour from la) < 8 then date_trunc('day', la) + interval '8 hours' when extract(hour from la) >= 22 then date_trunc('day', la) + interval '32 hours' else la end;
  insert into public.avisos (pessoa, tipo, quando, titulo, texto, rota, de) values (quem, 'amigos', la at time zone f, avisar.titulo, avisar.texto, '/amigos', causa);
  perform public.acordar_avisos();
exception when others then
  raise warning 'avisar: %', sqlerrm;
end $$;

create function public.avisar_amizade() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' and not new.aceita then
    perform public.avisar(new.para, new.de, (select apelido from public.perfis where id = new.de) || ' quer treinar com você', 'Aceite e ganhe uma testemunha para o próximo recorde.');
  elsif tg_op = 'UPDATE' and new.aceita and not old.aceita then
    perform public.avisar(new.de, new.para, (select apelido from public.perfis where id = new.para) || ' aceitou seu pedido', 'Agora tem plateia. Capricha.');
  end if;
  return null;
end $$;
create trigger avisar_amizade after insert or update on public.amizades for each row execute function public.avisar_amizade();

create function public.avisar_treino() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform public.avisar(new.para, new.de, (select apelido from public.perfis where id = new.de) || ' mandou um treino para você', '"' || new.nome || '". Pode ser presente, pode ser vingança. Abra para descobrir.');
  return null;
end $$;
create trigger avisar_treino after insert on public.treinos for each row execute function public.avisar_treino();

create function public.avisar_grupo() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not new.aceito and new.convidado_por is not null then
    perform public.avisar(new.pessoa, new.convidado_por, (select apelido from public.perfis where id = new.convidado_por) || ' chamou você para um grupo', 'O placar de "' || (select nome from public.grupos where id = new.grupo) || '" está desfalcado sem você.');
  end if;
  return null;
end $$;
create trigger avisar_grupo after insert on public.membros for each row execute function public.avisar_grupo();

/* Entrega à função o que está na hora e marca como enviado, tudo de uma vez, para nada sair em dobro. */
create function public.pegar_avisos() returns table (endereco text, chave text, segredo text, id bigint, tipo text, titulo text, texto text, rota text) language plpgsql security definer set search_path = '' as $$
begin
  return query with pegos as (
    update public.avisos v set enviado_em = now()
    where v.id in (select f.id from public.avisos f where f.enviado_em is null and f.quando <= now() order by f.quando limit 200 for update skip locked)
    returning v.*
  )
  select a.endereco, a.chave, a.segredo, p.id, p.tipo, p.titulo, p.texto, p.rota
  from pegos p join public.aparelhos a on a.pessoa = p.pessoa join public.perfis q on q.id = p.pessoa
  -- Servidor que ficou parado não despeja aviso velho, e quem já treinou não é lembrado de treinar.
  where p.quando > now() - interval '3 hours' and (p.dia is null or q.treinou_em is null or q.treinou_em < p.dia) and (p.tipo <> 'amigos' or a.amigos);
end $$;

create function public.limpar_avisos() returns void language sql security definer set search_path = '' as $$
  delete from public.avisos where enviado_em < now() - interval '7 days';
$$;

revoke execute on function public.guardar_copia(text, integer), public.chave_avisos(), public.acordar_avisos(), public.registrar_aparelho(text, text, text, text, boolean), public.esquecer_aparelho(text), public.agendar_avisos(jsonb),
  public.avisar(uuid, uuid, text, text), public.avisar_amizade(), public.avisar_treino(), public.avisar_grupo(), public.pegar_avisos(), public.limpar_avisos() from public, anon, authenticated;
grant execute on function public.guardar_copia(text, integer), public.chave_avisos(), public.registrar_aparelho(text, text, text, text, boolean), public.esquecer_aparelho(text), public.agendar_avisos(jsonb) to authenticated;
grant execute on function public.pegar_avisos() to service_role;

-- No teste local, que não tem estas extensões, os dois esquemas são de mentira.
do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_net') then create extension if not exists pg_net; end if;
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then create extension if not exists pg_cron; end if;
end $$;
select cron.schedule('entregar-avisos', '*/5 * * * *', 'select public.acordar_avisos()');
select cron.schedule('limpar-avisos', '17 6 * * *', 'select public.limpar_avisos(); delete from cron.job_run_details where end_time < now() - interval ''3 days''');

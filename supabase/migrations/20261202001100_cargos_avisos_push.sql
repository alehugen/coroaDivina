-- =====================================================================
-- Cargos da diretoria, avisos/lembretes para todos os sócios, sininho e push
--
--   aviso (ou lembrete agendado) → mensagens (sininho de cada sócio)
--                                → notificacoes tipo 'push' → webhook → enviar-notificacao
--   lembrete da escala na véspera → e-mail (como antes) + sininho + push
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1) Cargo (só o admin define)
-- ---------------------------------------------------------------------
alter table public.profiles
  add column cargo text check (cargo in ('Presidente', 'Tesoureiro', 'Secretário'));

create or replace function public.pode_avisar()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from profiles
    where id = auth.uid() and status = 'aprovado' and (role = 'admin' or cargo is not null)
  );
$$;

-- Igual à versão anterior, mais a trava do cargo
create or replace function public.tg_profiles_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.created_at is distinct from old.created_at then
    raise exception 'SEM_PERMISSAO' using errcode = '42501';
  end if;

  if auth.uid() is null or public.is_admin() then
    if new.status is distinct from old.status and new.status = 'aprovado' then
      new.aprovado_por := auth.uid();
      new.aprovado_em  := now();
    end if;
    return new;
  end if;

  if new.role is distinct from old.role
     or new.status is distinct from old.status
     or new.email is distinct from old.email
     or new.cargo is distinct from old.cargo
     or new.aprovado_por is distinct from old.aprovado_por
     or new.aprovado_em is distinct from old.aprovado_em then
    raise exception 'SEM_PERMISSAO' using errcode = '42501';
  end if;

  if new.grau is distinct from old.grau and not (public.is_qm() and new.id <> auth.uid()) then
    raise exception 'SEM_PERMISSAO' using errcode = '42501';
  end if;

  if new.exclusao_solicitada_em is distinct from old.exclusao_solicitada_em
     and coalesce(current_setting('escalas.rpc', true), '') <> 'on' then
    raise exception 'SEM_PERMISSAO' using errcode = '42501';
  end if;
  return new;
end $$;

-- minha_conta passa a devolver o cargo (muda o retorno → drop + create)
drop function if exists public.minha_conta();
create function public.minha_conta()
returns table (
  id uuid, nome text, email text, telefone text,
  role public.user_role, status public.user_status, is_orga boolean,
  receber_lembretes boolean, exclusao_solicitada_em timestamptz,
  grau public.grau, cargo text
) language sql stable security definer set search_path = public as $$
  select p.id, p.nome, p.email, p.telefone, p.role, p.status,
         public.is_orga() and p.grau in ('CDC', 'QM'),
         p.receber_lembretes, p.exclusao_solicitada_em, p.grau, p.cargo
  from profiles p where p.id = auth.uid();
$$;
revoke execute on function public.minha_conta() from anon, public;
grant execute on function public.minha_conta() to authenticated;

-- ---------------------------------------------------------------------
-- 2) Avisos (agora) e lembretes (enviar_em no futuro)
-- ---------------------------------------------------------------------
create table public.avisos (
  id         uuid primary key default gen_random_uuid(),
  titulo     text not null check (char_length(trim(titulo)) between 2 and 80),
  mensagem   text not null check (char_length(trim(mensagem)) between 2 and 500),
  enviar_em  timestamptz not null default now(),
  enviado_em timestamptz,
  remetente  text not null default '',
  autor_id   uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index avisos_pendentes_idx on public.avisos (enviar_em) where enviado_em is null;
create index avisos_autor_idx on public.avisos (autor_id);

alter table public.avisos enable row level security;
create policy avisos_select on public.avisos for select to authenticated using (public.pode_avisar());
create policy avisos_insert on public.avisos for insert to authenticated with check (public.pode_avisar());
create policy avisos_delete on public.avisos for delete to authenticated
  using (public.is_admin() or (public.pode_avisar() and autor_id = auth.uid()));

-- Só essas colunas vêm do app: autor, remetente e "enviado" são do banco
revoke all on public.avisos from anon, authenticated;
grant select, delete on public.avisos to authenticated;
grant insert (titulo, mensagem, enviar_em) on public.avisos to authenticated;

-- ---------------------------------------------------------------------
-- 3) Sininho: uma linha por sócio. Apagar o aviso tira do sininho de todos.
-- ---------------------------------------------------------------------
create table public.mensagens (
  id         uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  aviso_id   uuid references public.avisos (id) on delete cascade,
  titulo     text not null,
  corpo      text not null,
  remetente  text not null default '',
  url        text,
  lida_em    timestamptz,
  created_at timestamptz not null default now()
);
create index mensagens_profile_idx on public.mensagens (profile_id, created_at desc);
create index mensagens_aviso_idx on public.mensagens (aviso_id);

alter table public.mensagens enable row level security;
create policy mensagens_select on public.mensagens for select to authenticated using (profile_id = auth.uid());
create policy mensagens_update on public.mensagens for update to authenticated
  using (profile_id = auth.uid()) with check (profile_id = auth.uid());
revoke all on public.mensagens from anon, authenticated;
grant select, update (lida_em) on public.mensagens to authenticated;

alter publication supabase_realtime add table public.mensagens;

-- ---------------------------------------------------------------------
-- 4) Aparelhos com push ligado (só a Edge Function lê)
-- ---------------------------------------------------------------------
create table public.push_aparelhos (
  endpoint   text primary key check (endpoint like 'https://%' and char_length(endpoint) <= 2048),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  p256dh     text not null check (char_length(p256dh) <= 200),
  auth       text not null check (char_length(auth) <= 100),
  created_at timestamptz not null default now()
);
create index push_aparelhos_profile_idx on public.push_aparelhos (profile_id);
alter table public.push_aparelhos enable row level security;
revoke all on public.push_aparelhos from anon, authenticated;

-- O aparelho passa para quem está logado nele agora (celular compartilhado)
create or replace function public.registrar_push(p_endpoint text, p_p256dh text, p_auth text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_aprovado() then raise exception 'NAO_APROVADO' using errcode = '42501'; end if;
  insert into push_aparelhos (endpoint, profile_id, p256dh, auth)
  values (p_endpoint, auth.uid(), p_p256dh, p_auth)
  on conflict (endpoint) do update
    set profile_id = excluded.profile_id, p256dh = excluded.p256dh, auth = excluded.auth;
end $$;

create or replace function public.remover_push(p_endpoint text)
returns void language sql security definer set search_path = public as $$
  delete from push_aparelhos where endpoint = p_endpoint and profile_id = auth.uid();
$$;

revoke execute on function public.registrar_push(text, text, text), public.remover_push(text) from public, anon;
grant execute on function public.registrar_push(text, text, text), public.remover_push(text) to authenticated;

-- ---------------------------------------------------------------------
-- 5) Entrega
-- ---------------------------------------------------------------------
alter table public.notificacoes drop constraint if exists notificacoes_tipo_check;
alter table public.notificacoes add constraint notificacoes_tipo_check
  check (tipo in ('cadastro_aprovado', 'cancelamento', 'lembrete', 'exclusao_solicitada', 'push'));

-- Envia o que já venceu. Chamada ao criar um aviso imediato e pelo cron (lembretes agendados).
create or replace function public.enviar_avisos()
returns int language plpgsql security definer set search_path = public as $$
declare
  v     avisos%rowtype;
  v_qtd int := 0;
begin
  for v in
    select * from avisos where enviado_em is null and enviar_em <= now()
    order by enviar_em for update skip locked
  loop
    update avisos set enviado_em = now() where id = v.id;
    insert into mensagens (profile_id, aviso_id, titulo, corpo, remetente)
    select id, v.id, v.titulo, v.mensagem, v.remetente from profiles where status = 'aprovado';
    -- sem profile_id = todos os sócios ativos
    insert into notificacoes (tipo, payload) values ('push', jsonb_build_object(
      'titulo', v.titulo, 'corpo', v.mensagem, 'url', '/notificacoes', 'tag', v.id));
    v_qtd := v_qtd + 1;
  end loop;
  return v_qtd;
end $$;
revoke execute on function public.enviar_avisos() from public, anon, authenticated;

create or replace function public.tg_aviso_autor()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.autor_id := auth.uid();
  select coalesce(cargo, 'Administração') || ' · ' || nome into new.remetente from profiles where id = auth.uid();
  new.remetente := coalesce(new.remetente, 'Administração');
  return new;
end $$;
create trigger avisos_autor before insert on public.avisos
  for each row execute function public.tg_aviso_autor();

create or replace function public.tg_aviso_enviar()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform enviar_avisos();
  return null;
end $$;
create trigger avisos_enviar after insert on public.avisos
  for each row when (new.enviar_em <= now()) execute function public.tg_aviso_enviar();

-- Lembrete da véspera também no sininho e no push (tentativas = 0: o reenvio do e-mail não repete)
create or replace function public.tg_lembrete_no_app()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_titulo text := 'Amanhã você está na escala';
  v_corpo  text;
begin
  select string_agg((i ->> 'funcao') || case when i ->> 'papel' = 'responsavel' then ' (Responsável)' else '' end, ', ')
  into v_corpo from jsonb_array_elements(new.payload -> 'itens') i;

  insert into mensagens (profile_id, titulo, corpo, url)
  values ((new.payload ->> 'profile_id')::uuid, v_titulo, v_corpo, '/minhas-escalas');
  insert into notificacoes (tipo, payload) values ('push', jsonb_build_object(
    'profile_id', new.payload ->> 'profile_id', 'titulo', v_titulo, 'corpo', v_corpo,
    'url', '/minhas-escalas', 'tag', 'lembrete-' || (new.payload ->> 'data')));
  return null;
end $$;
create trigger notificacoes_lembrete_no_app after insert on public.notificacoes
  for each row when (new.tipo = 'lembrete' and new.tentativas = 0) execute function public.tg_lembrete_no_app();

create or replace function public.limpar_notificacoes()
returns int language plpgsql security definer set search_path = public as $$
declare v_qtd int;
begin
  delete from mensagens where created_at < now() - interval '180 days';
  delete from notificacoes where created_at < now() - interval '180 days';
  get diagnostics v_qtd = row_count;
  return v_qtd;
end $$;

do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'enviar-avisos';
    perform cron.schedule('enviar-avisos', '*/5 * * * *', 'select public.enviar_avisos()');
  end if;
end $$;

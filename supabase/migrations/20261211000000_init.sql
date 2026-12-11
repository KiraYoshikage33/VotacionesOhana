-- =====================================================================
--  Premios Ohana · Esquema de base de datos
--  Ediciones -> categorías -> nominados, votantes con código personal,
--  papeletas (una por votante y fase) y sus posiciones 1..4.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
--  Tablas
-- ---------------------------------------------------------------------

create table public.editions (
  id            uuid primary key default gen_random_uuid(),
  slug          text not null unique,                       -- '2026-27'
  name          text not null,                              -- 'Premios Ohana 2026/27'
  phase         text not null default 'cerrada'
                check (phase in ('cerrada', 'fase1', 'entre_fases', 'fase2', 'finalizada')),
  is_current    boolean not null default false,
  opens_at      timestamptz,                                -- para la cuenta atrás de la web
  gala_date     date,
  trailer_url   text,
  created_at    timestamptz not null default now()
);
-- Solo puede haber una edición "actual"
create unique index editions_one_current on public.editions (is_current) where is_current;

create table public.categories (
  id            uuid primary key default gen_random_uuid(),
  edition_id    uuid not null references public.editions(id) on delete cascade,
  position      int  not null default 0,
  name          text not null,
  description   text,
  color         text not null default 'lila' check (color in ('lila', 'verde', 'dorado', 'gris')),
  in_phase1     boolean not null default true,
  in_phase2     boolean not null default true,
  created_at    timestamptz not null default now()
);
create index categories_edition_idx on public.categories (edition_id, position);

create table public.nominees (
  id            uuid primary key default gen_random_uuid(),
  category_id   uuid not null references public.categories(id) on delete cascade,
  position      int  not null default 0,
  label         text not null,                              -- nombre visible
  short_label   text,                                       -- nombre corto para tablas (como en el Excel)
  media_type    text not null default 'none' check (media_type in ('none', 'image', 'video', 'audio')),
  media_url     text,
  thumb_url     text,
  in_phase2     boolean not null default false,             -- pasa a la fase final
  created_at    timestamptz not null default now()
);
create index nominees_category_idx on public.nominees (category_id, position);

create table public.voters (
  id            uuid primary key default gen_random_uuid(),
  edition_id    uuid not null references public.editions(id) on delete cascade,
  name          text not null,
  code          text not null,
  position      int  not null default 0,
  created_at    timestamptz not null default now(),
  unique (edition_id, code)
);

create table public.ballots (
  id            uuid primary key default gen_random_uuid(),
  edition_id    uuid not null references public.editions(id) on delete cascade,
  voter_id      uuid not null references public.voters(id) on delete cascade,
  phase         smallint not null check (phase in (1, 2)),
  created_at    timestamptz not null default now(),
  unique (voter_id, phase)                                  -- UN voto por persona y fase
);

create table public.ballot_entries (
  ballot_id     uuid not null references public.ballots(id) on delete cascade,
  category_id   uuid not null references public.categories(id) on delete cascade,
  nominee_id    uuid references public.nominees(id) on delete cascade,  -- null = se abstiene
  rank          smallint check (rank between 1 and 4),
  check ((nominee_id is null) = (rank is null))
);
create unique index ballot_entries_rank_uq    on public.ballot_entries (ballot_id, category_id, rank) where rank is not null;
create unique index ballot_entries_nominee_uq on public.ballot_entries (ballot_id, nominee_id) where nominee_id is not null;
create unique index ballot_entries_abst_uq    on public.ballot_entries (ballot_id, category_id) where nominee_id is null;
create index ballot_entries_category_idx      on public.ballot_entries (category_id);

create table public.admins (
  user_id       uuid primary key references auth.users(id) on delete cascade,
  created_at    timestamptz not null default now()
);

-- ---------------------------------------------------------------------
--  Utilidades
-- ---------------------------------------------------------------------

create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- Normaliza un código tal y como lo escribe la gente ("abcd 1234" -> "ABCD-1234")
create or replace function public.normalize_code(p_code text)
returns text
language sql immutable
as $$
  select upper(regexp_replace(trim(coalesce(p_code, '')), '[\s_]+', '-', 'g'));
$$;

-- Genera un código aleatorio difícil de adivinar, sin caracteres confusos (0/O, 1/I/L)
create or replace function public.generate_voter_code()
returns text
language plpgsql volatile
as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  result text := '';
  i int;
begin
  for i in 1..8 loop
    result := result || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    if i = 4 then result := result || '-'; end if;
  end loop;
  return result;
end;
$$;

-- Puntos según la posición: 1º = 4, 2º = 3, 3º = 2, 4º = 1
create or replace function public.rank_points(p_rank smallint)
returns int
language sql immutable
as $$ select case when p_rank between 1 and 4 then 5 - p_rank else 0 end; $$;

-- ---------------------------------------------------------------------
--  Funciones públicas para votar (la web solo puede hacer esto)
-- ---------------------------------------------------------------------

-- Comprueba un código y devuelve quién es y si ya ha votado en la fase abierta
create or replace function public.voter_login(p_code text)
returns json
language plpgsql stable security definer set search_path = public
as $$
declare
  v public.voters;
  e public.editions;
  cur_phase smallint;
begin
  select * into e from public.editions where is_current;
  if e.id is null then
    return json_build_object('ok', false, 'error', 'no_edition');
  end if;

  select * into v from public.voters where edition_id = e.id and code = public.normalize_code(p_code);
  if v.id is null then
    perform pg_sleep(0.6);  -- frena a quien intente adivinar códigos
    return json_build_object('ok', false, 'error', 'invalid_code');
  end if;

  cur_phase := case e.phase when 'fase1' then 1 when 'fase2' then 2 else null end;

  return json_build_object(
    'ok', true,
    'voter', json_build_object('id', v.id, 'name', v.name),
    'phase', cur_phase,
    'already_voted', cur_phase is not null and exists (
      select 1 from public.ballots b where b.voter_id = v.id and b.phase = cur_phase
    )
  );
end;
$$;

-- Registra la papeleta completa de una fase en una sola operación.
-- p_entries = [{ "category_id": uuid, "ranking": [nominee_id, ...] }, ...]
--   ranking vacío = se abstiene en esa categoría.
create or replace function public.submit_ballot(p_code text, p_phase int, p_entries jsonb)
returns json
language plpgsql volatile security definer set search_path = public
as $$
declare
  v public.voters;
  e public.editions;
  cur_phase smallint;
  new_ballot uuid;
  cat record;
  entry jsonb;
  ranking jsonb;
  expected int;
  eligible int;
  ranked_any boolean := false;
  i int;
  nom uuid;
begin
  select * into e from public.editions where is_current;
  if e.id is null then raise exception 'no_edition'; end if;

  cur_phase := case e.phase when 'fase1' then 1 when 'fase2' then 2 else null end;
  if cur_phase is null or cur_phase <> p_phase then
    raise exception 'voting_closed';
  end if;

  select * into v from public.voters where edition_id = e.id and code = public.normalize_code(p_code);
  if v.id is null then raise exception 'invalid_code'; end if;

  if jsonb_typeof(p_entries) <> 'array' then raise exception 'bad_payload'; end if;

  begin
    insert into public.ballots (edition_id, voter_id, phase) values (e.id, v.id, cur_phase)
    returning id into new_ballot;
  exception when unique_violation then
    raise exception 'already_voted';
  end;

  -- Cada categoría de la fase tiene que venir exactamente una vez
  for cat in
    select c.id from public.categories c
    where c.edition_id = e.id and (case cur_phase when 1 then c.in_phase1 else c.in_phase2 end)
  loop
    entry := null;
    select x into entry from jsonb_array_elements(p_entries) x where x->>'category_id' = cat.id::text limit 1;
    if entry is null then raise exception 'missing_category'; end if;
    if (select count(*) from jsonb_array_elements(p_entries) x where x->>'category_id' = cat.id::text) > 1 then
      raise exception 'duplicated_category';
    end if;

    ranking := coalesce(entry->'ranking', '[]'::jsonb);
    if jsonb_typeof(ranking) <> 'array' then raise exception 'bad_payload'; end if;

    select count(*) into eligible from public.nominees n
      where n.category_id = cat.id and (cur_phase = 1 or n.in_phase2);
    expected := least(4, eligible);

    if jsonb_array_length(ranking) = 0 then
      insert into public.ballot_entries (ballot_id, category_id) values (new_ballot, cat.id);
    else
      if jsonb_array_length(ranking) <> expected then raise exception 'incomplete_ranking'; end if;
      ranked_any := true;
      for i in 0 .. jsonb_array_length(ranking) - 1 loop
        nom := (ranking->>i)::uuid;
        if not exists (
          select 1 from public.nominees n
          where n.id = nom and n.category_id = cat.id and (cur_phase = 1 or n.in_phase2)
        ) then
          raise exception 'invalid_nominee';
        end if;
        insert into public.ballot_entries (ballot_id, category_id, nominee_id, rank)
          values (new_ballot, cat.id, nom, i + 1);
      end loop;
    end if;
  end loop;

  -- No se aceptan categorías que no sean de esta fase
  if exists (
    select 1 from jsonb_array_elements(p_entries) x
    where not exists (
      select 1 from public.categories c
      where c.id::text = x->>'category_id' and c.edition_id = e.id
        and (case cur_phase when 1 then c.in_phase1 else c.in_phase2 end)
    )
  ) then
    raise exception 'unknown_category';
  end if;

  if not ranked_any then raise exception 'empty_ballot'; end if;

  return json_build_object('ok', true, 'ballot_id', new_ballot);
end;
$$;

-- Lo que ve la web pública: edición actual con categorías y nominados de la fase
create or replace function public.public_edition()
returns json
language sql stable security definer set search_path = public
as $$
  select json_build_object(
    'id', e.id, 'slug', e.slug, 'name', e.name, 'phase', e.phase,
    'opens_at', e.opens_at, 'gala_date', e.gala_date, 'trailer_url', e.trailer_url,
    'categories', case when e.phase in ('fase1', 'fase2') then coalesce((
      select json_agg(json_build_object(
        'id', c.id, 'name', c.name, 'description', c.description, 'color', c.color, 'position', c.position,
        'nominees', coalesce((
          select json_agg(json_build_object(
            'id', n.id, 'label', n.label, 'media_type', n.media_type,
            'media_url', n.media_url, 'thumb_url', n.thumb_url
          ) order by n.position, n.created_at)
          from public.nominees n
          where n.category_id = c.id and (e.phase = 'fase1' or n.in_phase2)
        ), '[]'::json)
      ) order by c.position, c.created_at)
      from public.categories c
      where c.edition_id = e.id and (case e.phase when 'fase1' then c.in_phase1 else c.in_phase2 end)
    ), '[]'::json) else '[]'::json end
  )
  from public.editions e
  where e.is_current;
$$;

-- ---------------------------------------------------------------------
--  Seguridad (RLS): el público no puede leer nada directamente;
--  solo los administradores pueden leer y modificar todo.
-- ---------------------------------------------------------------------

alter table public.editions       enable row level security;
alter table public.categories     enable row level security;
alter table public.nominees       enable row level security;
alter table public.voters         enable row level security;
alter table public.ballots        enable row level security;
alter table public.ballot_entries enable row level security;
alter table public.admins         enable row level security;

create policy "admin all editions"   on public.editions       for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admin all categories" on public.categories     for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admin all nominees"   on public.nominees       for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admin all voters"     on public.voters         for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admin read ballots"   on public.ballots        for select to authenticated using (public.is_admin());
create policy "admin delete ballots" on public.ballots        for delete to authenticated using (public.is_admin());
create policy "admin read entries"   on public.ballot_entries for select to authenticated using (public.is_admin());
create policy "admin read self"      on public.admins         for select to authenticated using (user_id = auth.uid());

revoke all on function public.voter_login(text)               from public;
revoke all on function public.submit_ballot(text, int, jsonb) from public;
revoke all on function public.public_edition()                from public;
grant execute on function public.voter_login(text)               to anon, authenticated;
grant execute on function public.submit_ballot(text, int, jsonb) to anon, authenticated;
grant execute on function public.public_edition()                to anon, authenticated;
grant execute on function public.is_admin()                      to authenticated;
grant execute on function public.generate_voter_code()           to authenticated;

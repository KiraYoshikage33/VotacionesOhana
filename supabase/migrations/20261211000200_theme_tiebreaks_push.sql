-- =====================================================================
--  Color por edición, desempates, clasificación automática a fase 2
--  y notificaciones push.
-- =====================================================================

-- ---------- Color de la edición (cada año uno) ----------
alter table public.editions add column theme_color text not null default '#6d0ba5'
  check (theme_color ~ '^#[0-9a-fA-F]{6}$');

-- En las categorías que solo existen en fase 2 todos sus nominados son finalistas
create or replace function public.is_finalist(p_cat public.categories, p_nom public.nominees)
returns boolean language sql immutable
as $$ select p_nom.in_phase2 or not p_cat.in_phase1; $$;

-- ---------- Recuento ----------
-- Puntos de cada nominado en una fase (los que no reciben votos salen con 0)
create or replace function public.standings(p_edition uuid, p_phase int)
returns table (category_id uuid, nominee_id uuid, points int, firsts int, votes int)
language sql stable security definer set search_path = public
as $$
  select n.category_id, n.id,
         coalesce(sum(public.rank_points(x.rank)), 0)::int,
         count(*) filter (where x.rank = 1)::int,
         count(x.rank)::int
  from public.categories c
  join public.nominees n on n.category_id = c.id
  left join (
    select be.nominee_id, be.rank
    from public.ballot_entries be
    join public.ballots b on b.id = be.ballot_id and b.phase = p_phase
  ) x on x.nominee_id = n.id
  where c.edition_id = p_edition and public.is_admin()
  group by n.category_id, n.id;
$$;
revoke all on function public.standings(uuid, int) from public;

-- ---------- Desempates ----------
create table public.tiebreaks (
  id            uuid primary key default gen_random_uuid(),
  edition_id    uuid not null references public.editions(id) on delete cascade,
  category_id   uuid not null references public.categories(id) on delete cascade,
  phase         smallint not null check (phase in (1, 2)),
  nominee_ids   uuid[] not null,
  slots         int not null default 1 check (slots >= 1),    -- cuántos salen del desempate
  status        text not null default 'abierto' check (status in ('abierto', 'cerrado')),
  winner_ids    uuid[],
  created_at    timestamptz not null default now(),
  closed_at     timestamptz
);

create table public.tiebreak_votes (
  tiebreak_id   uuid not null references public.tiebreaks(id) on delete cascade,
  voter_id      uuid not null references public.voters(id) on delete cascade,
  nominee_ids   uuid[] not null,
  created_at    timestamptz not null default now(),
  primary key (tiebreak_id, voter_id)
);

alter table public.tiebreaks      enable row level security;
alter table public.tiebreak_votes enable row level security;
create policy "admin all tiebreaks"   on public.tiebreaks      for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admin all tb votes"    on public.tiebreak_votes for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Calcula quién pasa a la fase 2 y marca a los finalistas.
-- Si hay empate en el corte, NO decide: devuelve el empate para que se cree un desempate.
create or replace function public.admin_apply_finalists(p_edition uuid, p_create_tiebreaks boolean default true)
returns json
language plpgsql volatile security definer set search_path = public
as $$
declare
  cat record;
  ranked record;
  cutoff int;
  above int;
  tied uuid[];
  result json[] := '{}';
  qualified uuid[];
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;

  for cat in
    select c.* from public.categories c
    where c.edition_id = p_edition and c.in_phase1 and c.in_phase2
    order by c.position
  loop
    -- 4º mejor resultado de la categoría
    select s.points into cutoff from public.standings(p_edition, 1) s
      where s.category_id = cat.id order by s.points desc offset 3 limit 1;

    if cutoff is null then  -- 4 nominados o menos: pasan todos
      update public.nominees set in_phase2 = true where category_id = cat.id;
      result := result || json_build_object('category_id', cat.id, 'name', cat.name, 'status', 'ok')::json;
      continue;
    end if;

    select array_agg(s.nominee_id) into qualified from public.standings(p_edition, 1) s
      where s.category_id = cat.id and s.points > cutoff;
    qualified := coalesce(qualified, '{}');
    above := cardinality(qualified);

    select array_agg(s.nominee_id) into tied from public.standings(p_edition, 1) s
      where s.category_id = cat.id and s.points = cutoff;

    update public.nominees set in_phase2 = (id = any(qualified)) where category_id = cat.id;

    if above + cardinality(tied) <= 4 then
      update public.nominees set in_phase2 = true where id = any(tied);
      result := result || json_build_object('category_id', cat.id, 'name', cat.name, 'status', 'ok')::json;
    else
      result := result || json_build_object('category_id', cat.id, 'name', cat.name, 'status', 'tie',
        'tied', tied, 'slots', 4 - above)::json;
      if p_create_tiebreaks then
        delete from public.tiebreaks t where t.category_id = cat.id and t.phase = 1 and t.status = 'abierto';
        insert into public.tiebreaks (edition_id, category_id, phase, nominee_ids, slots)
          values (p_edition, cat.id, 1, tied, 4 - above);
      end if;
    end if;
  end loop;

  return array_to_json(result);
end;
$$;

-- Cierra un desempate: los más votados ganan; si siguen empatados, el admin elige (p_force)
create or replace function public.admin_close_tiebreak(p_tiebreak uuid, p_force uuid[] default null)
returns json
language plpgsql volatile security definer set search_path = public
as $$
declare
  t public.tiebreaks;
  winners uuid[];
  cutoff int;
  above uuid[];
  at_cut uuid[];
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  select * into t from public.tiebreaks where id = p_tiebreak;
  if t.id is null then raise exception 'not_found'; end if;

  if p_force is not null then
    winners := p_force;
  else
    with counts as (
      select nid, count(v.voter_id)::int as n
      from unnest(t.nominee_ids) nid
      left join public.tiebreak_votes v on v.tiebreak_id = t.id and nid = any(v.nominee_ids)
      group by nid
    )
    select n into cutoff from counts order by n desc offset t.slots - 1 limit 1;
    with counts as (
      select nid, count(v.voter_id)::int as n
      from unnest(t.nominee_ids) nid
      left join public.tiebreak_votes v on v.tiebreak_id = t.id and nid = any(v.nominee_ids)
      group by nid
    )
    select array_agg(nid) filter (where n > cutoff), array_agg(nid) filter (where n = cutoff)
      into above, at_cut from counts;
    above := coalesce(above, '{}');
    if cardinality(above) + cardinality(at_cut) > t.slots then
      return json_build_object('ok', false, 'error', 'still_tied', 'above', above, 'tied', at_cut);
    end if;
    winners := above || at_cut;
  end if;

  update public.tiebreaks set status = 'cerrado', winner_ids = winners, closed_at = now() where id = t.id;
  if t.phase = 1 then
    update public.nominees set in_phase2 = true where id = any(winners);
  end if;
  return json_build_object('ok', true, 'winners', winners);
end;
$$;

-- Desempates abiertos de la edición actual (para la web pública)
create or replace function public.public_tiebreaks()
returns json
language sql stable security definer set search_path = public
as $$
  select coalesce(json_agg(json_build_object(
    'id', t.id, 'phase', t.phase, 'slots', t.slots,
    'category', json_build_object('id', c.id, 'name', c.name, 'color', c.color),
    'nominees', (
      select json_agg(json_build_object('id', n.id, 'label', n.label, 'media_type', n.media_type,
        'media_url', n.media_url, 'thumb_url', n.thumb_url) order by n.position)
      from public.nominees n where n.id = any(t.nominee_ids)
    )
  ) order by c.position), '[]'::json)
  from public.tiebreaks t
  join public.editions e on e.id = t.edition_id and e.is_current
  join public.categories c on c.id = t.category_id
  where t.status = 'abierto';
$$;

create or replace function public.submit_tiebreak(p_code text, p_tiebreak uuid, p_nominees uuid[])
returns json
language plpgsql volatile security definer set search_path = public
as $$
declare
  v public.voters;
  t public.tiebreaks;
begin
  select t2.* into t from public.tiebreaks t2
    join public.editions e on e.id = t2.edition_id and e.is_current
    where t2.id = p_tiebreak;
  if t.id is null or t.status <> 'abierto' then raise exception 'tiebreak_closed'; end if;

  select * into v from public.voters where edition_id = t.edition_id and code = public.normalize_code(p_code);
  if v.id is null then raise exception 'invalid_code'; end if;

  if cardinality(p_nominees) <> t.slots
     or (select count(distinct x) from unnest(p_nominees) x) <> t.slots
     or not (p_nominees <@ t.nominee_ids) then
    raise exception 'invalid_choice';
  end if;

  begin
    insert into public.tiebreak_votes (tiebreak_id, voter_id, nominee_ids) values (t.id, v.id, p_nominees);
  exception when unique_violation then
    raise exception 'already_voted';
  end;
  return json_build_object('ok', true);
end;
$$;

-- ---------- Reglas de fase 2 con categorías "solo fase 2" ----------
create or replace function public.public_edition()
returns json
language sql stable security definer set search_path = public
as $$
  select json_build_object(
    'id', e.id, 'slug', e.slug, 'name', e.name, 'phase', e.phase, 'theme_color', e.theme_color,
    'opens_at', e.opens_at, 'gala_date', e.gala_date, 'trailer_url', e.trailer_url,
    'open_tiebreaks', (select count(*) from public.tiebreaks t where t.edition_id = e.id and t.status = 'abierto'),
    'categories', case when e.phase in ('fase1', 'fase2') then coalesce((
      select json_agg(json_build_object(
        'id', c.id, 'name', c.name, 'description', c.description, 'color', c.color, 'position', c.position,
        'nominees', coalesce((
          select json_agg(json_build_object(
            'id', n.id, 'label', n.label, 'media_type', n.media_type,
            'media_url', n.media_url, 'thumb_url', n.thumb_url
          ) order by n.position, n.created_at)
          from public.nominees n
          where n.category_id = c.id and (e.phase = 'fase1' or public.is_finalist(c, n))
        ), '[]'::json)
      ) order by c.position, c.created_at)
      from public.categories c
      where c.edition_id = e.id and (case e.phase when 'fase1' then c.in_phase1 else c.in_phase2 end)
    ), '[]'::json) else '[]'::json end
  )
  from public.editions e
  where e.is_current;
$$;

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
    perform pg_sleep(0.6);
    return json_build_object('ok', false, 'error', 'invalid_code');
  end if;

  cur_phase := case e.phase when 'fase1' then 1 when 'fase2' then 2 else null end;

  return json_build_object(
    'ok', true,
    'voter', json_build_object('id', v.id, 'name', v.name),
    'phase', cur_phase,
    'already_voted', cur_phase is not null and exists (
      select 1 from public.ballots b where b.voter_id = v.id and b.phase = cur_phase
    ),
    'voted_tiebreaks', coalesce((
      select json_agg(tv.tiebreak_id) from public.tiebreak_votes tv
      join public.tiebreaks t on t.id = tv.tiebreak_id and t.status = 'abierto'
      where tv.voter_id = v.id
    ), '[]'::json)
  );
end;
$$;

-- submit_ballot: igual que antes, pero los nominados válidos en fase 2 usan is_finalist
create or replace function public.submit_ballot(p_code text, p_phase int, p_entries jsonb)
returns json
language plpgsql volatile security definer set search_path = public
as $$
declare
  v public.voters;
  e public.editions;
  cur_phase smallint;
  new_ballot uuid;
  cat public.categories;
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

  for cat in
    select c.* from public.categories c
    where c.edition_id = e.id and (case cur_phase when 1 then c.in_phase1 else c.in_phase2 end)
  loop
    if (select count(*) from jsonb_array_elements(p_entries) x where x->>'category_id' = cat.id::text) <> 1 then
      raise exception 'missing_category';
    end if;
    select x into entry from jsonb_array_elements(p_entries) x where x->>'category_id' = cat.id::text limit 1;

    ranking := coalesce(entry->'ranking', '[]'::jsonb);
    if jsonb_typeof(ranking) <> 'array' then raise exception 'bad_payload'; end if;

    select count(*) into eligible from public.nominees n
      where n.category_id = cat.id and (cur_phase = 1 or public.is_finalist(cat, n));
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
          where n.id = nom and n.category_id = cat.id and (cur_phase = 1 or public.is_finalist(cat, n))
        ) then
          raise exception 'invalid_nominee';
        end if;
        insert into public.ballot_entries (ballot_id, category_id, nominee_id, rank)
          values (new_ballot, cat.id, nom, i + 1);
      end loop;
    end if;
  end loop;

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

-- ---------- Notificaciones push ----------
create table public.push_subscriptions (
  endpoint      text primary key,
  p256dh        text not null,
  auth          text not null,
  user_agent    text,
  created_at    timestamptz not null default now()
);
create table public.push_log (
  id            uuid primary key default gen_random_uuid(),
  title         text not null,
  body          text,
  url           text,
  sent          int not null default 0,
  failed        int not null default 0,
  created_at    timestamptz not null default now()
);
alter table public.push_subscriptions enable row level security;
alter table public.push_log           enable row level security;
create policy "admin read subs" on public.push_subscriptions for select to authenticated using (public.is_admin());
create policy "admin del subs"  on public.push_subscriptions for delete to authenticated using (public.is_admin());
create policy "admin all log"   on public.push_log           for all    to authenticated using (public.is_admin()) with check (public.is_admin());

create or replace function public.push_subscribe(p_endpoint text, p_p256dh text, p_auth text, p_user_agent text default null)
returns void
language sql volatile security definer set search_path = public
as $$
  insert into public.push_subscriptions (endpoint, p256dh, auth, user_agent)
  values (p_endpoint, p_p256dh, p_auth, left(p_user_agent, 300))
  on conflict (endpoint) do update set p256dh = excluded.p256dh, auth = excluded.auth;
$$;

create or replace function public.push_unsubscribe(p_endpoint text)
returns void
language sql volatile security definer set search_path = public
as $$ delete from public.push_subscriptions where endpoint = p_endpoint; $$;

-- ---------- Permisos ----------
revoke all on function public.public_tiebreaks()                          from public;
revoke all on function public.submit_tiebreak(text, uuid, uuid[])         from public;
revoke all on function public.push_subscribe(text, text, text, text)      from public;
revoke all on function public.push_unsubscribe(text)                      from public;
revoke all on function public.admin_apply_finalists(uuid, boolean)        from public;
revoke all on function public.admin_close_tiebreak(uuid, uuid[])          from public;
grant execute on function public.public_tiebreaks()                       to anon, authenticated;
grant execute on function public.submit_tiebreak(text, uuid, uuid[])      to anon, authenticated;
grant execute on function public.push_subscribe(text, text, text, text)   to anon, authenticated;
grant execute on function public.push_unsubscribe(text)                   to anon, authenticated;
grant execute on function public.admin_apply_finalists(uuid, boolean)     to authenticated;
grant execute on function public.admin_close_tiebreak(uuid, uuid[])       to authenticated;
grant execute on function public.standings(uuid, int)                     to authenticated;
grant execute on function public.public_edition()                         to anon, authenticated;
grant execute on function public.voter_login(text)                        to anon, authenticated;
grant execute on function public.submit_ballot(text, int, jsonb)          to anon, authenticated;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.tiebreak_votes;
  end if;
end $$;

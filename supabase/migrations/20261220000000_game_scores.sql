-- Ranking de tiempos del juego de parejas (/juego).
-- El público no toca la tabla: guarda con submit_game_score y lee con game_top.

create table if not exists public.game_scores (
  id bigint generated always as identity primary key,
  name text not null,
  ms integer not null,
  moves integer not null,
  pairs smallint not null,
  created_at timestamptz not null default now()
);
create index if not exists game_scores_rank_idx on public.game_scores (pairs, ms, moves);
create index if not exists game_scores_name_idx on public.game_scores (lower(name));

alter table public.game_scores enable row level security;
drop policy if exists game_scores_admin on public.game_scores;
create policy game_scores_admin on public.game_scores for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Guarda una partida. Comprueba lo básico para que no se cuelen tiempos imposibles.
create or replace function public.submit_game_score(p_name text, p_ms int, p_moves int, p_pairs int)
returns int
language plpgsql volatile security definer set search_path = public
as $$
declare
  v_name text := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
  v_rank int;
begin
  if char_length(v_name) < 2 or char_length(v_name) > 20 then
    raise exception 'El nombre tiene que tener entre 2 y 20 letras';
  end if;
  if p_pairs is null or p_pairs < 4 or p_pairs > 30 then
    raise exception 'Partida no válida';
  end if;
  -- hacen falta al menos tantos intentos como parejas, y voltear cartas lleva su tiempo
  if p_moves is null or p_moves < p_pairs or p_moves > 500 or p_ms is null or p_ms < p_pairs * 700 or p_ms > 3600000 then
    raise exception 'Partida no válida';
  end if;
  -- como mucho una partida cada 5 segundos con el mismo nombre
  if exists (select 1 from game_scores where lower(name) = lower(v_name) and created_at > now() - interval '5 seconds') then
    raise exception 'Espera un momento antes de volver a guardar';
  end if;

  insert into game_scores (name, ms, moves, pairs) values (v_name, p_ms, p_moves, p_pairs);

  select 1 + count(*) into v_rank from (
    select min(ms) as best from game_scores
    where pairs = p_pairs and lower(name) <> lower(v_name)
    group by lower(name)
  ) b where b.best < (select min(ms) from game_scores where pairs = p_pairs and lower(name) = lower(v_name));
  return v_rank;
end;
$$;

-- La mejor marca de cada jugador, de más rápido a más lento.
create or replace function public.game_top(p_pairs int, p_limit int default 10)
returns table (name text, ms int, moves int, created_at timestamptz)
language sql stable security definer set search_path = public
as $$
  select * from (
    select distinct on (lower(s.name)) s.name, s.ms, s.moves, s.created_at
    from game_scores s
    where s.pairs = p_pairs
    order by lower(s.name), s.ms, s.moves, s.created_at
  ) best
  order by best.ms, best.moves, best.created_at
  limit least(greatest(coalesce(p_limit, 10), 1), 50)
$$;

revoke all on function public.submit_game_score(text, int, int, int) from public;
revoke all on function public.game_top(int, int) from public;
grant execute on function public.submit_game_score(text, int, int, int) to anon, authenticated;
grant execute on function public.game_top(int, int) to anon, authenticated;

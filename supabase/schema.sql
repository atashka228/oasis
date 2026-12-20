-- НЕКСУС: онлайн-таблица рекордов.
-- Вставь целиком в Supabase → SQL Editor → Run. Повторный запуск безопасен.
--
-- Защита от подделки:
--  * игроки входят анонимно (Supabase Auth), ник привязан к их аккаунту — чужой ник не занять;
--  * таблицы закрыты (RLS без политик), писать и читать можно только через функции ниже;
--  * очки считает сервер по той же формуле, что и игра, — клиент присылает только время и статистику;
--  * время ниже физически возможного и слишком частые отправки отклоняются;
--  * призрак принимается, только если его длина совпадает со временем заезда.
-- Обойти можно только подделкой самого времени в разумных пределах — полностью это не исключить.

create table if not exists public.players (
  id uuid primary key references auth.users on delete cascade,
  nick text not null check (nick ~ '^[A-Za-zА-Яа-яЁё0-9_-]{2,12}$'),
  frags int not null default 0 check (frags between 0 and 16),
  updated_at timestamptz not null default now()
);
create unique index if not exists players_nick_ci on public.players (lower(nick));
alter table public.players add column if not exists ach int not null default 0 check (ach between 0 and 13);

create table if not exists public.runs (
  id bigserial primary key,
  player uuid not null references public.players on delete cascade,
  challenge text not null check (challenge in ('race', 'hotel', 'fort')),
  time real not null,
  score int not null,
  stats jsonb not null,
  ghost jsonb,
  created_at timestamptz not null default now()
);
-- first — первое прохождение (один раз), full — забег на время по всей игре
alter table public.runs drop constraint if exists runs_challenge_check;
alter table public.runs add constraint runs_challenge_check check (challenge in ('race', 'hotel', 'fort', 'first', 'full'));
create index if not exists runs_board on public.runs (challenge, time);
create index if not exists runs_player on public.runs (player, created_at desc);

alter table public.players enable row level security;
alter table public.runs enable row level security;
revoke all on public.players, public.runs from anon, authenticated;

-- Ник, число найденных фрагментов и достижений.
drop function if exists public.set_profile(text, int);
create or replace function public.set_profile(p_nick text, p_frags int, p_ach int default 0)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  if exists (select 1 from players where lower(nick) = lower(p_nick) and id <> uid) then
    raise exception 'nick_taken';
  end if;
  insert into players (id, nick, frags, ach) values (uid, p_nick, least(greatest(p_frags, 0), 16), least(greatest(coalesce(p_ach, 0), 0), 13))
  on conflict (id) do update
    set nick = excluded.nick, frags = greatest(players.frags, excluded.frags), ach = greatest(players.ach, excluded.ach), updated_at = now();
end $$;

-- Результат испытания. Возвращает очки, посчитанные сервером.
create or replace function public.submit_run(p_challenge text, p_time real, p_stats jsonb, p_ghost jsonb default null)
returns int language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  t real := p_time;
  sc int;
  n int;
  best real;
  g jsonb := null;
  lim real;
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  if not exists (select 1 from players where id = uid) then raise exception 'no_profile'; end if;
  if exists (select 1 from runs where player = uid and created_at > now() - interval '10 seconds') then
    raise exception 'too_fast';
  end if;
  -- первое прохождение длится часами, забег — до 10 ч, испытание — до 30 мин
  lim := 1800;
  if p_challenge = 'first' then lim := 360000; elsif p_challenge = 'full' then lim := 36000; end if;
  if t is null or t > lim then raise exception 'bad_time'; end if;

  if p_challenge = 'race' then
    -- до финиша в тоннеле 3000 px, задний ход не быстрее 300 px/с даже с нитро
    if t < 10 then raise exception 'bad_time'; end if;
    if (p_stats->>'crashes')::int not between 0 and 1000 or (p_stats->>'nitro')::int not between 0 and 40 then raise exception 'bad_stats'; end if;
    sc := greatest(100, round(1000 + greatest(0, (90 - t) * 40) - (p_stats->>'crashes')::int * 50 + (p_stats->>'nitro')::int * 25));
  elsif p_challenge = 'hotel' then
    if t < 20 then raise exception 'bad_time'; end if;
    if (p_stats->>'scares')::int not between 0 and 1000 or (p_stats->>'lates')::int not between 0 and 1000 then raise exception 'bad_stats'; end if;
    sc := greatest(100, round(1000 + greatest(0, (300 - t) * 8) - (p_stats->>'scares')::int * 80 - (p_stats->>'lates')::int * 150));
  elsif p_challenge = 'fort' then
    if t < 12 then raise exception 'bad_time'; end if;
    if (p_stats->>'deaths')::int not between 0 and 1000 then raise exception 'bad_stats'; end if;
    sc := greatest(100, round(1000 + greatest(0, (240 - t) * 6) + case when (p_stats->>'crown')::boolean then 300 else 0 end - (p_stats->>'deaths')::int * 80));
  elsif p_challenge in ('first', 'full') then
    -- все три испытания подряд: не быстрее суммы их минимумов
    if t < 45 then raise exception 'bad_time'; end if;
    if p_challenge = 'first' and exists (select 1 from runs where player = uid and challenge = 'first') then raise exception 'already_done'; end if;
    sc := greatest(100, round(6000 - t * 10));
  else
    raise exception 'bad_challenge';
  end if;

  -- призрак гонки храним только для личного рекорда и только правдоподобный (20 точек x,y в секунду)
  if p_challenge = 'race' and p_ghost is not null and jsonb_typeof(p_ghost->'pts') = 'array' then
    n := jsonb_array_length(p_ghost->'pts');
    select min(time) into best from runs where player = uid and challenge = 'race';
    if n between t * 30 and t * 50 + 20 and n <= 80000 and (best is null or t < best) then
      g := jsonb_build_object('hz', 20, 'pts', p_ghost->'pts');
    end if;
  end if;

  insert into runs (player, challenge, time, score, stats, ghost) values (uid, p_challenge, t, sc, p_stats, g);
  return sc;
end $$;

-- Таблица по испытанию: лучшее время и лучшие очки каждого игрока.
create or replace function public.get_board(p_challenge text)
returns table (nick text, best_time real, best_score int, runs bigint, frags int)
language sql stable security definer set search_path = public as $$
  select p.nick, min(r.time), max(r.score), count(*), p.frags
  from runs r join players p on p.id = r.player
  where r.challenge = p_challenge
  group by p.id
  order by min(r.time)
  limit 20;
$$;

-- Общий зачёт: сумма лучших очков испытаний + 100 за фрагмент + 500 за испытание + 100 за достижение (как в игре).
create or replace function public.get_overall()
returns table (nick text, total bigint, frags int, done bigint)
language sql stable security definer set search_path = public as $$
  select p.nick, coalesce(sum(b.s), 0) + p.frags * 100 + count(b.s) * 500 + p.ach * 100, p.frags, count(b.s)
  from players p
  left join (select player, challenge, max(score) s from runs where challenge in ('race', 'hotel', 'fort') group by player, challenge) b on b.player = p.id
  group by p.id
  order by 2 desc
  limit 20;
$$;

-- Призрак самого быстрого соперника (не свой).
create or replace function public.get_ghost(p_challenge text)
returns table (nick text, best_time real, ghost jsonb)
language sql stable security definer set search_path = public as $$
  select p.nick, r.time, r.ghost
  from runs r join players p on p.id = r.player
  where r.challenge = p_challenge and r.ghost is not null and r.player is distinct from auth.uid()
  order by r.time
  limit 1;
$$;

-- в Supabase новые функции по умолчанию доступны anon и authenticated — забираем и выдаём явно
revoke execute on function public.set_profile, public.submit_run, public.get_board, public.get_overall, public.get_ghost from public, anon, authenticated;
grant execute on function public.set_profile, public.submit_run to authenticated;
grant execute on function public.get_board, public.get_overall, public.get_ghost to anon, authenticated;

-- Cozy Lure Initial Schema with strict Row Level Security (RLS)

create table if not exists public.player_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  coins integer not null default 50 check (coins >= 0),
  rod_level integer not null default 1 check (rod_level >= 1 and rod_level <= 5),
  tank_level integer not null default 1 check (tank_level >= 1 and tank_level <= 4),
  equipped_lure_id text not null default 'mini_spoon',
  unlocked_lures jsonb not null default '["mini_spoon"]'::jsonb,
  active_buff jsonb null,
  updated_at timestamptz not null default now()
);

create table if not exists public.tank_fish (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  species_id text not null,
  map_id text not null,
  weight_kg numeric(6,2) not null check (weight_kg > 0),
  length_cm integer not null check (length_cm > 0),
  rarity text not null,
  caught_at timestamptz not null default now()
);

create index if not exists idx_tank_fish_user_id on public.tank_fish (user_id);

create table if not exists public.fishdex_entries (
  user_id uuid not null references auth.users (id) on delete cascade,
  species_id text not null,
  catch_count integer not null default 1 check (catch_count >= 1),
  best_weight_kg numeric(6,2) not null check (best_weight_kg > 0),
  best_length_cm integer not null check (best_length_cm > 0),
  first_caught_at timestamptz not null default now(),
  primary key (user_id, species_id)
);

create table if not exists public.cooking_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  recipe_id text not null,
  buff_expires_at timestamptz null,
  created_at timestamptz not null default now()
);

alter table public.player_profiles enable row level security;
alter table public.tank_fish enable row level security;
alter table public.fishdex_entries enable row level security;
alter table public.cooking_logs enable row level security;

create policy "Users manage own profile"
  on public.player_profiles
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users manage own tank fish"
  on public.tank_fish
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users manage own fishdex"
  on public.fishdex_entries
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users manage own cooking logs"
  on public.cooking_logs
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

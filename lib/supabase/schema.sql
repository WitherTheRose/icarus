-- Enable pgcrypto for gen_random_uuid()
create extension if not exists "pgcrypto";

-- 1. Profiles table (linked to Supabase Auth users)
create table if not exists public.profiles (
  id uuid references auth.users on delete cascade primary key,
  username text unique,
  display_name text,
  bio text,
  avatar_url text,
  created_at timestamptz default now() not null,
  updated_at timestamptz default now() not null
);

-- 2. Artworks table
create table if not exists public.artworks (
  id uuid default gen_random_uuid() primary key,
  artist_id uuid references public.profiles(id) on delete cascade not null,
  title text not null,
  description text,
  preview_url text not null,
  full_res_url text,
  copyright_notice text default '© All Rights Reserved' not null,
  license_type text default 'Personal Use Only' not null,
  is_published boolean default false not null,
  created_at timestamptz default now() not null,
  updated_at timestamptz default now() not null
);

-- 3. Commissions table
create table if not exists public.commissions (
  id uuid default gen_random_uuid() primary key,
  client_id uuid references public.profiles(id) on delete cascade not null,
  artist_id uuid references public.profiles(id) on delete cascade not null,
  title text not null,
  brief text,
  status text default 'pending' not null,
  agreed_price numeric(10, 2),
  created_at timestamptz default now() not null,
  updated_at timestamptz default now() not null
);

-- Enable Row Level Security (RLS)
alter table public.profiles enable row level security;
alter table public.artworks enable row level security;
alter table public.commissions enable row level security;

-- Profiles policies
drop policy if exists "Profiles are viewable by everyone" on public.profiles;
create policy "Profiles are viewable by everyone"
  on public.profiles for select
  using (true);

drop policy if exists "Users can insert their own profile" on public.profiles;
create policy "Users can insert their own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile"
  on public.profiles for update
  using (auth.uid() = id);

-- Artworks policies
drop policy if exists "Published artworks are viewable by everyone" on public.artworks;
create policy "Published artworks are viewable by everyone"
  on public.artworks for select
  using (is_published = true or auth.uid() = artist_id);

drop policy if exists "Artists can insert their own artworks" on public.artworks;
create policy "Artists can insert their own artworks"
  on public.artworks for insert
  with check (auth.uid() = artist_id);

drop policy if exists "Artists can update their own artworks" on public.artworks;
create policy "Artists can update their own artworks"
  on public.artworks for update
  using (auth.uid() = artist_id);

drop policy if exists "Artists can delete their own artworks" on public.artworks;
create policy "Artists can delete their own artworks"
  on public.artworks for delete
  using (auth.uid() = artist_id);

-- Commissions policies
drop policy if exists "Participants can view their commissions" on public.commissions;
create policy "Participants can view their commissions"
  on public.commissions for select
  using (auth.uid() = client_id or auth.uid() = artist_id);

drop policy if exists "Clients can create commissions" on public.commissions;
create policy "Clients can create commissions"
  on public.commissions for insert
  with check (auth.uid() = client_id);

drop policy if exists "Participants can update their commissions" on public.commissions;
create policy "Participants can update their commissions"
  on public.commissions for update
  using (auth.uid() = client_id or auth.uid() = artist_id);

  -- Table-level permissions for Supabase API roles
grant usage on schema public to anon, authenticated;

grant select on public.profiles to anon, authenticated;
grant insert, update on public.profiles to authenticated;

grant select on public.artworks to anon, authenticated;
grant insert, update, delete on public.artworks to authenticated;

grant select, insert, update on public.commissions to authenticated;

alter table public.artworks
add column if not exists full_res_url text;

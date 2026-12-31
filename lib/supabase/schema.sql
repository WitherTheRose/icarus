-- 1. User profiles (artists & clients + direct payment handles)
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text unique not null,
  display_name text,
  role text not null default 'client' check (role in ('artist', 'client', 'both')),
  bio text default '',
  avatar_url text,
  direct_payment_notes text default '', -- e.g. UPI / PayPal / Ko-fi / invoice instructions
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Artworks / portfolio items (copyright & preview vs full-res tracking)
create table if not exists public.artworks (
  id uuid primary key default gen_random_uuid(),
  artist_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  description text default '',
  preview_url text not null,          -- watermarked / low-res public preview
  fullres_storage_key text,           -- private R2/S3/Supabase object key
  copyright_notice text not null default 'All rights reserved. Non-AI human-made work.',
  license_type text not null default 'personal_use',
  is_published boolean not null default true,
  created_at timestamptz not null default now()
);

-- 3. Commissions (direct workflow without platform fees)
create table if not exists public.commissions (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles (id) on delete cascade,
  artist_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  brief text not null,
  budget_amount numeric(12, 2),
  currency text not null default 'USD',
  status text not null default 'requested' check (
    status in ('requested', 'accepted', 'in_progress', 'delivered', 'completed', 'cancelled')
  ),
  payment_status text not null default 'unpaid' check (
    payment_status in ('unpaid', 'deposit_sent', 'paid_direct')
  ),
  delivery_notes text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Auto-create a profile row when a new auth user signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  base_username text;
begin
  base_username := coalesce(
    nullif(new.raw_user_meta_data->>'username', ''),
    'artist_' || left(replace(new.id::text, '-', ''), 8)
  );

  insert into public.profiles (id, username, display_name)
  values (
    new.id,
    base_username,
    coalesce(new.raw_user_meta_data->>'full_name', base_username)
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Enable Row Level Security
alter table public.profiles enable row level security;
alter table public.artworks enable row level security;
alter table public.commissions enable row level security;

-- Profiles policies
create policy "Profiles are viewable by everyone"
  on public.profiles for select
  using (true);

create policy "Users can insert their own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

create policy "Users can update their own profile"
  on public.profiles for update
  using (auth.uid() = id);

-- Artworks policies
create policy "Published artworks are viewable by everyone"
  on public.artworks for select
  using (is_published = true or auth.uid() = artist_id);

create policy "Artists can insert their own artworks"
  on public.artworks for insert
  with check (auth.uid() = artist_id);

create policy "Artists can update their own artworks"
  on public.artworks for update
  using (auth.uid() = artist_id);

create policy "Artists can delete their own artworks"
  on public.artworks for delete
  using (auth.uid() = artist_id);

-- Commissions policies
create policy "Participants can view their commissions"
  on public.commissions for select
  using (auth.uid() = client_id or auth.uid() = artist_id);

create policy "Clients can create commissions"
  on public.commissions for insert
  with check (auth.uid() = client_id);

create policy "Participants can update their commissions"
  on public.commissions for update
  using (auth.uid() = client_id or auth.uid() = artist_id);
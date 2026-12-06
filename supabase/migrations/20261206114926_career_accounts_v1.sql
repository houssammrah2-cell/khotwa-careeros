create table if not exists public.candidate_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  profile jsonb not null
    check (jsonb_typeof(profile) = 'object' and octet_length(profile::text) <= 131072),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.application_kits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  job_title text not null check (length(job_title) between 1 and 180),
  organization text check (organization is null or length(organization) <= 180),
  locale text not null check (locale in ('fr', 'ar', 'en')),
  input_data jsonb not null
    check (jsonb_typeof(input_data) = 'object' and octet_length(input_data::text) <= 65536),
  output_data jsonb not null
    check (jsonb_typeof(output_data) = 'object' and octet_length(output_data::text) <= 262144),
  created_at timestamptz not null default now()
);

create index if not exists application_kits_user_created_idx
  on public.application_kits (user_id, created_at desc);

alter table public.candidate_profiles enable row level security;
alter table public.application_kits enable row level security;

revoke all on table public.candidate_profiles, public.application_kits from anon, authenticated;
grant select, insert, update, delete on table public.candidate_profiles, public.application_kits to authenticated;

drop policy if exists candidate_profiles_owner_all on public.candidate_profiles;
create policy candidate_profiles_owner_all
  on public.candidate_profiles
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists application_kits_owner_all on public.application_kits;
create policy application_kits_owner_all
  on public.application_kits
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

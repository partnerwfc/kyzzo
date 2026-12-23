create extension if not exists btree_gist with schema extensions;

create table public.professionals (
  id uuid primary key references auth.users (id) on delete cascade,
  business_name text not null default '',
  created_at timestamptz not null default now()
);

create table public.clients (
  id uuid primary key default gen_random_uuid(),
  pro_id uuid not null default auth.uid() references public.professionals (id) on delete cascade,
  full_name text not null check (length(trim(full_name)) > 0),
  email text,
  phone text,
  notes text,
  created_at timestamptz not null default now(),
  unique (id, pro_id)
);

create table public.services (
  id uuid primary key default gen_random_uuid(),
  pro_id uuid not null default auth.uid() references public.professionals (id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  duration_minutes integer not null check (duration_minutes > 0),
  price_cents integer not null check (price_cents >= 0),
  created_at timestamptz not null default now(),
  unique (id, pro_id)
);

create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  pro_id uuid not null default auth.uid() references public.professionals (id) on delete cascade,
  client_id uuid not null,
  service_id uuid not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status text not null default 'scheduled' check (status in ('scheduled', 'completed', 'cancelled')),
  created_at timestamptz not null default now(),
  check (ends_at > starts_at),
  -- La cliente et la prestation doivent appartenir à la même professionnelle.
  foreign key (client_id, pro_id) references public.clients (id, pro_id),
  foreign key (service_id, pro_id) references public.services (id, pro_id),
  constraint appointments_no_overlap exclude using gist (
    pro_id with =,
    tstzrange(starts_at, ends_at) with &&
  ) where (status <> 'cancelled')
);

create index on public.clients (pro_id);
create index on public.services (pro_id);
create index on public.appointments (client_id, pro_id);
create index on public.appointments (service_id, pro_id);

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.professionals (id, business_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'business_name', ''));
  return new;
end;
$$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

alter table public.professionals enable row level security;
alter table public.clients enable row level security;
alter table public.services enable row level security;
alter table public.appointments enable row level security;

revoke all on public.professionals, public.clients, public.services, public.appointments from anon, authenticated;
grant select, update (business_name) on public.professionals to authenticated;
grant select, insert, update, delete on public.clients, public.services, public.appointments to authenticated;

create policy "own profile select" on public.professionals for select to authenticated
  using (id = (select auth.uid()));
create policy "own profile update" on public.professionals for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "own clients" on public.clients for all to authenticated
  using (pro_id = (select auth.uid())) with check (pro_id = (select auth.uid()));
create policy "own services" on public.services for all to authenticated
  using (pro_id = (select auth.uid())) with check (pro_id = (select auth.uid()));
create policy "own appointments" on public.appointments for all to authenticated
  using (pro_id = (select auth.uid())) with check (pro_id = (select auth.uid()));

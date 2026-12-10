-- MAKEUP France - espace collaborateurs
-- À exécuter dans Supabase > SQL Editor avant le premier lancement.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique,
  full_name text not null default '',
  email text not null,
  phone text,
  instagram text,
  tiktok text,
  followers text,
  address text,
  test text,
  test2 text,
  date_of_birth date,
  role text not null default 'collaborator' check (role in ('collaborator','admin')),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now()
);

-- Ajout idempotent des nouveaux champs pour les projets déjà initialisés.
alter table public.profiles add column if not exists test text;
alter table public.profiles add column if not exists test2 text;
alter table public.profiles add column if not exists date_of_birth date;

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  collaborator_id uuid not null references public.profiles(id) on delete cascade,
  reference text not null,
  products text not null,
  status text not null default 'En préparation' check (status in ('En préparation','Expédiée','Livrée','Annulée')),
  tracking_number text,
  tracking_url text,
  created_at timestamptz not null default now(),
  unique (reference)
);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, username, full_name, email, phone, instagram, tiktok, followers, address, test, test2, date_of_birth)
  values (
    new.id,
    lower(coalesce(new.raw_user_meta_data->>'username','')),
    coalesce(new.raw_user_meta_data->>'full_name',''),
    new.email,
    new.raw_user_meta_data->>'phone',
    new.raw_user_meta_data->>'instagram',
    new.raw_user_meta_data->>'tiktok',
    new.raw_user_meta_data->>'followers',
    new.raw_user_meta_data->>'address',
    new.raw_user_meta_data->>'test',
    new.raw_user_meta_data->>'test2',
    nullif(new.raw_user_meta_data->>'date_of_birth', '')::date
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()) and role = 'admin');
$$;

alter table public.profiles enable row level security;
alter table public.orders enable row level security;

-- Chaque collaborateur ne lit que son profil. Les administrateurs voient et gèrent tous les profils.
drop policy if exists "profile read own or admin" on public.profiles;
create policy "profile read own or admin" on public.profiles for select to authenticated
using (id = (select auth.uid()) or public.is_admin());
drop policy if exists "admin update profiles" on public.profiles;
create policy "admin update profiles" on public.profiles for update to authenticated
using (public.is_admin()) with check (public.is_admin());

-- Un collaborateur ne consulte ses commandes qu'après validation. L'administrateur gère toutes les commandes.
drop policy if exists "orders read own approved or admin" on public.orders;
create policy "orders read own approved or admin" on public.orders for select to authenticated
using ((collaborator_id = (select auth.uid()) and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.status = 'approved')) or public.is_admin());
drop policy if exists "admin insert orders" on public.orders;
create policy "admin insert orders" on public.orders for insert to authenticated
with check (public.is_admin());
drop policy if exists "admin update orders" on public.orders;
create policy "admin update orders" on public.orders for update to authenticated
using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admin delete orders" on public.orders;
create policy "admin delete orders" on public.orders for delete to authenticated
using (public.is_admin());

-- IMPORTANT : après avoir créé votre propre compte, exécutez cette commande en remplaçant l'adresse.
-- Elle attribue le rôle administrateur au compte correspondant.
-- update public.profiles set role = 'admin', status = 'approved' where email = 'VOTRE-EMAIL@exemple.fr';

-- Intitulés personnalisables du formulaire public d'inscription.
-- Les valeurs sont des libellés publics (aucune donnée personnelle ni secret).
create table if not exists public.portal_settings (
  id text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.portal_settings enable row level security;
drop policy if exists "public can read signup labels" on public.portal_settings;
create policy "public can read signup labels" on public.portal_settings
  for select to anon, authenticated using (id = 'signup_field_labels');
drop policy if exists "admin insert portal settings" on public.portal_settings;
create policy "admin insert portal settings" on public.portal_settings
  for insert to authenticated with check (public.is_admin());
drop policy if exists "admin update portal settings" on public.portal_settings;
create policy "admin update portal settings" on public.portal_settings
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

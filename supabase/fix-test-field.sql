-- MAKEUP : répare l'enregistrement et l'affichage du champ TEST.
-- À exécuter une seule fois dans Supabase > SQL Editor.

-- 1) Récupère la valeur TEST déjà enregistrée dans les métadonnées Auth
-- pour les profils existants, lorsque cette valeur est disponible.
update public.profiles as p
set test2 = u.raw_user_meta_data->>'test2'
from auth.users as u
where u.id = p.id
  and coalesce(p.test2, '') = ''
  and coalesce(u.raw_user_meta_data->>'test2', '') <> '';

-- 2) Met à jour le déclencheur pour enregistrer TEST lors des prochaines inscriptions.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (
    id, username, full_name, email, phone, instagram, tiktok,
    followers, address, test, test2, date_of_birth
  )
  values (
    new.id,
    lower(coalesce(new.raw_user_meta_data->>'username', '')),
    coalesce(new.raw_user_meta_data->>'full_name', ''),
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

-- Le déclencheur existant appelle déjà cette fonction : inutile de le recréer.

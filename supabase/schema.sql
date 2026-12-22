-- Einmal komplett im SQL-Editor von Supabase ausführen. Mehrfaches Ausführen schadet nicht.
-- Grundsatz: Nur wer in "mitglieder" steht, darf irgendetwas sehen oder schreiben.

create table if not exists public.mitglieder (
  user_id uuid primary key references auth.users (id) on delete cascade
);
create sequence if not exists public.stand_zaehler;
create table if not exists public.eintraege (
  id text primary key check (length(id) between 1 and 120),
  art text not null check (art in ('artikel','produkt','kauf','laden','ort','preis','termin','aufgabe','plan','zettel','einst')),
  daten jsonb not null default '{}' check (jsonb_typeof(daten) = 'object' and length(daten::text) < 20000),
  geaendert bigint not null,
  geloescht boolean not null default false,
  stand bigint not null default 0
);
create index if not exists eintraege_stand on public.eintraege (stand);
create table if not exists public.push_abos (
  endpoint text primary key check (endpoint like 'https://%' and length(endpoint) < 1000),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  abo jsonb not null check (length(abo::text) < 3000)
);

create or replace function public.ist_mitglied() returns boolean
language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.mitglieder where user_id = (select auth.uid())) $$;
revoke all on function public.ist_mitglied() from public, anon;
grant execute on function public.ist_mitglied() to authenticated, service_role;

-- Die neuere Änderung gewinnt. "stand" zählt hoch, damit jedes Handy nur Neues abholt.
create or replace function public.eintrag_stempeln() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Eine falsch gehende Handy-Uhr darf spätere Änderungen nicht blockieren.
  new.geaendert := least(new.geaendert, (extract(epoch from now()) * 1000)::bigint + 60000);
  if tg_op = 'UPDATE' and new.geaendert < old.geaendert then return null; end if;
  new.stand := nextval('public.stand_zaehler');
  return new;
end $$;
revoke all on function public.eintrag_stempeln() from public, anon, authenticated;
drop trigger if exists stempel on public.eintraege;
create trigger stempel before insert or update on public.eintraege for each row execute function public.eintrag_stempeln();

alter table public.mitglieder enable row level security;
alter table public.eintraege enable row level security;
alter table public.push_abos enable row level security;

revoke all on public.mitglieder, public.eintraege, public.push_abos from anon, authenticated;
revoke all on sequence public.stand_zaehler from anon, authenticated;
grant select, insert, update on public.eintraege to authenticated;
grant select, insert, update, delete on public.push_abos to authenticated;
grant all on public.mitglieder, public.eintraege, public.push_abos to service_role;

drop policy if exists lesen on public.eintraege;
drop policy if exists anlegen on public.eintraege;
drop policy if exists aendern on public.eintraege;
create policy lesen on public.eintraege for select to authenticated using ((select public.ist_mitglied()));
create policy anlegen on public.eintraege for insert to authenticated with check ((select public.ist_mitglied()));
create policy aendern on public.eintraege for update to authenticated using ((select public.ist_mitglied())) with check ((select public.ist_mitglied()));

drop policy if exists eigene on public.push_abos;
create policy eigene on public.push_abos for all to authenticated
  using (user_id = (select auth.uid()) and (select public.ist_mitglied()))
  with check (user_id = (select auth.uid()) and (select public.ist_mitglied()));

-- Fotos: privater Speicher, nur JPEG, höchstens 3 MB
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos', 'fotos', false, 3145728, array['image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = 3145728, allowed_mime_types = array['image/jpeg'];
drop policy if exists kasama_fotos on storage.objects;
create policy kasama_fotos on storage.objects for all to authenticated
  using (bucket_id = 'fotos' and (select public.ist_mitglied()))
  with check (bucket_id = 'fotos' and (select public.ist_mitglied()));

-- Nach dem Anlegen der beiden Konten (Authentication > Users) einmal ausführen.
-- Trägt ALLE vorhandenen Konten ein. Vorher prüfen, dass dort wirklich nur ihr zwei steht.
insert into public.mitglieder (user_id) select id from auth.users on conflict do nothing;
select count(*) as mitglieder from public.mitglieder;

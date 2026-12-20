-- GDPR: cancellazione di un residente e scadenze di conservazione.

-- Un guasto può restare senza autore: rimangono palazzina, date e stato.
alter table segnalazioni alter column autore drop not null;
alter table segnalazioni drop constraint segnalazioni_autore_fkey;
alter table segnalazioni add constraint segnalazioni_autore_fkey
  foreign key (autore) references profili on delete set null;

-- I file non si possono eliminare in SQL: Supabase lo vieta, perché resterebbero sul disco.
-- Il database scrive qui quali foto togliere; lo studio le elimina con l'API Storage
-- appena qualcuno apre l'app (apps/pianerottolo/src/lib/pulizia.ts).
create table file_da_cancellare (
  percorso text primary key,
  created_at timestamptz not null default now()
);
alter table file_da_cancellare enable row level security;

create policy "file da cancellare: legge lo staff" on file_da_cancellare for select to authenticated
  using (es_staff());
-- La riga si toglie solo quando la foto non c'è più: una pulizia a metà non si dimentica nulla.
create policy "file da cancellare: tolgo se la foto non c'è più" on file_da_cancellare for delete to authenticated
  using (es_staff() and not exists (
    select 1 from storage.objects o where o.bucket_id = 'foto' and o.name = file_da_cancellare.percorso
  ));
-- Lo staff elimina solo le foto in lista, non una qualsiasi.
create policy "storage foto: lo staff elimina quelle in lista" on storage.objects for delete to authenticated
  using (bucket_id = 'foto' and es_staff() and exists (
    select 1 from file_da_cancellare f where f.percorso = storage.objects.name
  ));

-- Mette in lista le foto caricate per queste segnalazioni. Il percorso è {palazzina}/{segnalazione}/{foto}.jpg:
-- si guarda nello Storage e non in segnalazione_foto, così si trovano anche le foto rimaste senza riga.
create function accoda_foto(p_segnalazioni uuid[]) returns void
language sql security definer set search_path = public as $$
  insert into file_da_cancellare (percorso)
  select name from storage.objects
  where bucket_id = 'foto' and (storage.foldername(name))[2] = any (p_segnalazioni::text[])
  on conflict do nothing;
$$;

-- Diritto alla cancellazione (art. 17). Tutto insieme o niente: è una sola transazione.
create function cancella_residente(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not es_titolare() then
    raise exception 'solo il titolare può cancellare un residente' using errcode = '42501';
  end if;
  if not exists (select 1 from profili where user_id = p_user and ruolo = 'residente') then
    raise exception 'utente non trovato o non residente' using errcode = 'P0002';
  end if;

  perform accoda_foto(array(select id from segnalazioni where autore = p_user));
  delete from segnalazione_foto where segnalazione_id in (select id from segnalazioni where autore = p_user);
  update segnalazioni set descrizione = 'Testo cancellato', autore = null where autore = p_user;
  delete from auth.users where id = p_user; -- a cascata: sessioni, profilo, residenze
end;
$$;

-- Conservazione limitata (art. 5.1.e). Gli stessi tempi sono scritti nelle due informative
-- e in docs/gdpr.md: se cambiano qui, cambiano anche lì.
create function applica_scadenze() returns void
language plpgsql security definer set search_path = public as $$
declare
  scadute uuid[] := array(
    select id from segnalazioni where stato = 'chiusa' and chiusa_at < now() - interval '24 months'
  );
begin
  perform accoda_foto(scadute);
  delete from segnalazioni where id = any (scadute);
  delete from richieste_prova where created_at < now() - interval '12 months';
end;
$$;

revoke execute on function accoda_foto(uuid[]) from public, anon, authenticated;
revoke execute on function applica_scadenze() from public, anon, authenticated;
revoke execute on function cancella_residente(uuid) from public, anon;
grant execute on function applica_scadenze() to service_role;
grant execute on function cancella_residente(uuid) to authenticated;

create extension if not exists pg_cron;
select cron.schedule('scadenze-gdpr', '0 3 * * *', 'select public.applica_scadenze()');

-- Sicurezza (V3). La verifica la fa Postgres, a ogni query, chiunque la faccia:
-- la PWA, la console del browser o un curl. L'interfaccia non filtra niente
-- che il database non filtri già.

-- Chi sono io? Lette dalla tabella `profili` / `residenze` con l'utente del token.
-- `security definer` serve a leggere quelle tabelle senza ricadere nelle loro policy.
create function es_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profili where user_id = auth.uid() and ruolo in ('dipendente', 'titolare'));
$$;

create function es_titolare() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profili where user_id = auth.uid() and ruolo = 'titolare');
$$;

create function palazzine_mie() returns setof uuid
language sql stable security definer set search_path = public as $$
  select palazzina_id from residenze where user_id = auth.uid();
$$;

alter table palazzine enable row level security;
alter table profili enable row level security;
alter table residenze enable row level security;
alter table documenti enable row level security;
alter table segnalazioni enable row level security;
alter table segnalazione_foto enable row level security;
alter table pagina_pubblica enable row level security;
alter table richieste_prova enable row level security;

-- palazzine: il residente vede le sue, lo staff tutte.
create policy "palazzine: le mie o staff" on palazzine for select to authenticated
  using (id in (select palazzine_mie()) or es_staff());

-- profili / residenze: ognuno vede i propri, lo staff tutti.
create policy "profili: il mio o staff" on profili for select to authenticated
  using (user_id = auth.uid() or es_staff());
create policy "residenze: le mie o staff" on residenze for select to authenticated
  using (user_id = auth.uid() or es_staff());

-- documenti: leggere solo quelli delle mie palazzine; scrivere solo lo staff.
create policy "documenti: leggo quelli delle mie palazzine" on documenti for select to authenticated
  using (palazzina_id in (select palazzine_mie()) or es_staff());
create policy "documenti: lo staff carica" on documenti for insert to authenticated
  with check (es_staff());
create policy "documenti: lo staff modifica" on documenti for update to authenticated
  using (es_staff()) with check (es_staff());
create policy "documenti: lo staff cancella" on documenti for delete to authenticated
  using (es_staff());

-- segnalazioni: il residente crea solo sulle sue palazzine e a nome suo,
-- vede solo le sue; lo staff vede tutto e cambia lo stato.
create policy "segnalazioni: creo sulle mie palazzine" on segnalazioni for insert to authenticated
  with check (autore = auth.uid() and palazzina_id in (select palazzine_mie()) and stato = 'aperta');
create policy "segnalazioni: vedo le mie o staff" on segnalazioni for select to authenticated
  using (autore = auth.uid() or es_staff());
create policy "segnalazioni: lo staff aggiorna" on segnalazioni for update to authenticated
  using (es_staff()) with check (es_staff());

-- foto: si aggiungono solo a una propria segnalazione; le vede l'autore o lo staff.
create policy "foto: aggiungo alle mie segnalazioni" on segnalazione_foto for insert to authenticated
  with check (exists (select 1 from segnalazioni s where s.id = segnalazione_id and s.autore = auth.uid()));
create policy "foto: vedo le mie o staff" on segnalazione_foto for select to authenticated
  using (es_staff() or exists (select 1 from segnalazioni s where s.id = segnalazione_id and s.autore = auth.uid()));

-- pagina pubblica: la legge chiunque (anche senza login), la modifica solo il titolare.
create policy "pagina: lettura pubblica" on pagina_pubblica for select to anon, authenticated
  using (true);
create policy "pagina: modifica il titolare" on pagina_pubblica for update to authenticated
  using (es_titolare()) with check (es_titolare());

-- richieste_prova: nessuna policy per anon/authenticated. Scrive solo il server
-- della vetrina (service role, che ignora la RLS); legge lo staff.
create policy "richieste: legge lo staff" on richieste_prova for select to authenticated
  using (es_staff());

-- ── Storage ─────────────────────────────────────────────────────────────
-- Il primo pezzo del percorso è l'id della palazzina: {palazzina_id}/...
insert into storage.buckets (id, name, public) values
  ('documenti', 'documenti', false),
  ('foto', 'foto', false);

create policy "storage documenti: leggo le mie palazzine" on storage.objects for select to authenticated
  using (bucket_id = 'documenti' and (
    es_staff() or ((storage.foldername(name))[1])::uuid in (select palazzine_mie())
  ));
create policy "storage documenti: lo staff carica" on storage.objects for insert to authenticated
  with check (bucket_id = 'documenti' and es_staff());

-- Foto: {palazzina_id}/{segnalazione_id}/{foto_id}.jpg
create policy "storage foto: carico nelle mie palazzine" on storage.objects for insert to authenticated
  with check (bucket_id = 'foto' and ((storage.foldername(name))[1])::uuid in (select palazzine_mie()));
create policy "storage foto: vedo le mie o staff" on storage.objects for select to authenticated
  using (bucket_id = 'foto' and (es_staff() or owner_id = auth.uid()::text));

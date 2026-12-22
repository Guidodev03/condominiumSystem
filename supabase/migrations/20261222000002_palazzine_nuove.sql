-- Un condominio nuovo in gestione: lo studio aggiunge la palazzina dall'app.
-- Solo aggiungere: cambiarla o toglierla resta dal pannello di Supabase
-- (togliere una palazzina cancellerebbe con lei documenti e segnalazioni).

alter table palazzine
  add constraint palazzine_nome_non_vuoto check (btrim(nome) <> ''),
  add constraint palazzine_indirizzo_non_vuoto check (btrim(indirizzo) <> '');

-- Due «Condominio Via Milano 12» negli elenchi dello studio non si distinguono.
create unique index palazzine_nome_unico on palazzine (lower(btrim(nome)));

create policy "palazzine: lo staff aggiunge" on palazzine for insert to authenticated
  with check (es_staff());

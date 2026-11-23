-- Schema del Pianerottolo: chi abita dove, documenti, segnalazioni, pagina pubblica.

create type ruolo as enum ('residente', 'dipendente', 'titolare');
create type tipo_documento as enum ('verbale', 'preventivo');
create type stato_segnalazione as enum ('aperta', 'presa_in_carico', 'chiusa');

create table palazzine (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  indirizzo text not null
);

-- Un profilo per ogni utente di Auth. `codice` c'è solo per i residenti
-- (è la parte leggibile del QR: ROSSI01).
create table profili (
  user_id uuid primary key references auth.users on delete cascade,
  ruolo ruolo not null,
  nome text not null,
  codice text unique,
  check ((ruolo = 'residente') = (codice is not null))
);

-- QUI sta scritto chi abita dove. Molti-a-molti: si può avere casa in due palazzine.
create table residenze (
  user_id uuid not null references profili on delete cascade,
  palazzina_id uuid not null references palazzine on delete cascade,
  primary key (user_id, palazzina_id)
);

create table documenti (
  id uuid primary key default gen_random_uuid(),
  palazzina_id uuid not null references palazzine on delete cascade,
  tipo tipo_documento not null,
  titolo text not null,
  data_assemblea date not null,
  storage_path text not null,
  caricato_da uuid references profili on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create index on documenti (palazzina_id, data_assemblea desc);

-- L'id lo genera il telefono: se la rete cade e si riprova, non si crea un doppione.
create table segnalazioni (
  id uuid primary key,
  palazzina_id uuid not null references palazzine on delete cascade,
  autore uuid not null references profili on delete cascade,
  descrizione text not null check (char_length(descrizione) between 1 and 280),
  stato stato_segnalazione not null default 'aperta',
  created_at timestamptz not null default now(),
  presa_in_carico_at timestamptz,
  chiusa_at timestamptz
);
create index on segnalazioni (stato, created_at desc);

create table segnalazione_foto (
  id uuid primary key,
  segnalazione_id uuid not null references segnalazioni on delete cascade,
  storage_path text not null,
  created_at timestamptz not null default now()
);

-- Una sola riga: il testo e i tre prezzi che Marelli ritocca la domenica sera.
create table pagina_pubblica (
  id smallint primary key default 1 check (id = 1),
  testo text not null check (char_length(testo) between 1 and 1200),
  prezzo_fino_50 integer not null check (prezzo_fino_50 > 0),
  prezzo_51_150 integer not null check (prezzo_51_150 > 0),
  prezzo_oltre_150 integer not null check (prezzo_oltre_150 > 0),
  updated_at timestamptz not null default now(),
  updated_by uuid references profili on delete set null
);

insert into pagina_pubblica (testo, prezzo_fino_50, prezzo_51_150, prezzo_oltre_150) values (
  'Sono Giancarlo Marelli e faccio l''amministratore da ventidue anni. Il Pianerottolo è il modo in cui tengo informati i residenti delle mie 180 palazzine senza passare la giornata al telefono: verbali e preventivi sempre a portata di mano, guasti segnalati con una foto invece di quattro chiamate. Lo usiamo ogni giorno in studio. Ora lo offro anche ai colleghi.',
  90, 160, 240
);

create table richieste_prova (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  studio text not null,
  n_condomini integer not null check (n_condomini > 0),
  telefono text not null,
  created_at timestamptz not null default now(),
  notificata_at timestamptz,
  errore_notifica text
);

-- R4: quando lo studio cambia lo stato, la data la mette il database
-- (non il browser, che potrebbe avere l'orologio sbagliato).
create function segnalazioni_date_stato() returns trigger
language plpgsql as $$
begin
  if new.stato is distinct from old.stato then
    if new.stato = 'presa_in_carico' then new.presa_in_carico_at := now(); end if;
    if new.stato = 'chiusa' then
      new.chiusa_at := now();
      new.presa_in_carico_at := coalesce(new.presa_in_carico_at, now());
    end if;
  end if;
  return new;
end;
$$;

create trigger segnalazioni_date_stato before update on segnalazioni
  for each row execute function segnalazioni_date_stato();

-- Pagina pubblica: data e autore dell'ultima modifica.
create function pagina_pubblica_aggiornata() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end;
$$;

create trigger pagina_pubblica_aggiornata before update on pagina_pubblica
  for each row execute function pagina_pubblica_aggiornata();

-- Lettera con QR persa o fotografata: lo studio genera un segreto nuovo.
-- Il vecchio smette di funzionare e le sessioni aperte vengono chiuse.
create function rigenera_codice(p_user uuid) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare
  segreto text;
begin
  if not es_staff() then
    raise exception 'solo lo studio può rigenerare un codice' using errcode = '42501';
  end if;
  if not exists (select 1 from profili where user_id = p_user and ruolo = 'residente') then
    raise exception 'utente non trovato o non residente' using errcode = 'P0002';
  end if;

  segreto := encode(gen_random_bytes(24), 'hex');
  update auth.users set encrypted_password = crypt(segreto, gen_salt('bf')), updated_at = now()
    where id = p_user;
  delete from auth.sessions where user_id = p_user;
  return segreto;
end;
$$;

revoke execute on function rigenera_codice(uuid) from public, anon;
grant execute on function rigenera_codice(uuid) to authenticated;

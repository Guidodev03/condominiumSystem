-- Le persone dello studio, gestite dal titolare.
-- Un dipendente nuovo non riceve una password da nessuno: gli arriva un'email per sceglierla
-- (la manda Auth dal browser con resetPasswordForEmail, dopo crea_dipendente).

-- Il titolare aggiunge un dipendente. La password iniziale è casuale e nessuno la conosce.
create function crea_dipendente(p_nome text, p_email text) returns uuid
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_nome text := btrim(p_nome);
  v_email text := lower(btrim(p_email));
  v_user uuid;
begin
  if not es_titolare() then
    raise exception 'solo il titolare può aggiungere una persona allo studio' using errcode = '42501';
  end if;
  if coalesce(v_nome, '') = '' then
    raise exception 'manca il nome' using errcode = '22023';
  end if;
  if coalesce(v_email, '') !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'email non valida' using errcode = '22023';
  end if;
  if exists (select 1 from auth.users u where u.email = v_email) then
    raise exception 'esiste già un utente con questa email' using errcode = '23505';
  end if;

  v_user := crea_utente_auth(v_email, encode(gen_random_bytes(24), 'hex'));
  insert into profili (user_id, ruolo, nome) values (v_user, 'dipendente', v_nome);
  return v_user;
end;
$$;

-- Chi lavora nello studio, con l'email (sta in auth.users, che il browser non legge).
-- `ultimo_accesso` vuoto: non ha ancora aperto l'email di invito.
create function elenco_staff()
returns table (user_id uuid, nome text, ruolo ruolo, email text, ultimo_accesso timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not es_titolare() then
    raise exception 'solo il titolare vede le persone dello studio' using errcode = '42501';
  end if;
  return query
    select p.user_id, p.nome, p.ruolo, u.email::text, u.last_sign_in_at
    from profili p join auth.users u on u.id = p.user_id
    where p.ruolo in ('dipendente', 'titolare')
    order by p.ruolo desc, p.nome; -- prima il titolare, poi i dipendenti
end;
$$;

-- Un dipendente lascia lo studio: l'accesso sparisce subito (docs/gdpr.md: «finché lavorano nello studio»).
-- I documenti che ha caricato restano, senza il suo nome.
create function rimuovi_dipendente(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not es_titolare() then
    raise exception 'solo il titolare può togliere una persona dallo studio' using errcode = '42501';
  end if;
  -- Solo dipendenti: così il titolare non può togliere sé stesso, né un residente.
  if not exists (select 1 from profili where user_id = p_user and ruolo = 'dipendente') then
    raise exception 'utente non trovato o non dipendente' using errcode = 'P0002';
  end if;
  delete from auth.users where id = p_user; -- a cascata: sessioni e profilo
end;
$$;

revoke execute on function crea_dipendente(text, text) from public, anon;
revoke execute on function elenco_staff() from public, anon;
revoke execute on function rimuovi_dipendente(uuid) from public, anon;
grant execute on function crea_dipendente(text, text) to authenticated;
grant execute on function elenco_staff() to authenticated;
grant execute on function rimuovi_dipendente(uuid) to authenticated;

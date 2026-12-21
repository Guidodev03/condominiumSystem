-- Gestione degli utenti dal pannello dello studio, senza passare da Supabase Studio.
-- Il browser non può usare la service role: le funzioni qui sotto controllano chi chiama
-- (es_staff / es_titolare) e fanno tutto in una sola transazione.

create extension if not exists unaccent with schema extensions;

-- Crea un utente di Auth come lo creerebbe GoTrue (righe confrontate con un utente del seed).
-- I token vuoti devono essere '' e non NULL: con NULL GoTrue non riesce a leggere l'utente al login.
-- Nessuno la può chiamare dall'esterno: la usano solo le funzioni di questo file.
create function crea_utente_auth(p_email text, p_password text) returns uuid
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_id uuid := gen_random_uuid();
  v_email text := lower(btrim(p_email));
begin
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    confirmation_token, recovery_token, email_change_token_new, email_change,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at
  ) values (
    '00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', v_email,
    crypt(p_password, gen_salt('bf')), now(),
    '', '', '', '',
    '{"provider": "email", "providers": ["email"]}', '{"email_verified": true}', now(), now()
  );
  -- La colonna `email` di identities la calcola Postgres da identity_data.
  insert into auth.identities (provider_id, user_id, identity_data, provider, created_at, updated_at)
  values (
    v_id::text, v_id,
    jsonb_build_object('sub', v_id::text, 'email', v_email, 'email_verified', false, 'phone_verified', false),
    'email', now(), now()
  );
  return v_id;
end;
$$;

-- Nuovo residente: utente, profilo e palazzine insieme, o niente.
-- Il codice è il cognome (ultima parola del nome, senza accenti) più il primo numero libero: ROSSI01, ROSSI02…
-- Il segreto si restituisce una volta sola, per stampare la lettera: nel database resta solo l'hash.
create function crea_residente(p_nome text, p_palazzine uuid[])
returns table (user_id uuid, codice text, segreto text)
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_nome text := btrim(p_nome);
  v_base text;
  v_codice text;
  v_user uuid;
  v_segreto text := encode(gen_random_bytes(24), 'hex');
begin
  if not es_staff() then
    raise exception 'solo lo studio può creare un residente' using errcode = '42501';
  end if;
  if coalesce(v_nome, '') = '' then
    raise exception 'manca il nome del residente' using errcode = '22023';
  end if;
  if coalesce(cardinality(p_palazzine), 0) = 0
     or exists (select 1 from unnest(p_palazzine) x where x not in (select p.id from palazzine p)) then
    raise exception 'scegli almeno una palazzina' using errcode = '22023';
  end if;

  v_base := left(upper(regexp_replace(unaccent(substring(v_nome from '(\S+)$')), '[^A-Za-z]', '', 'g')), 20);
  if v_base = '' then v_base := 'RESIDENTE'; end if;

  for n in 1..99 loop
    v_codice := v_base || lpad(n::text, 2, '0');
    continue when exists (select 1 from profili p where p.codice = v_codice);
    begin
      v_user := crea_utente_auth(v_codice || '@residenti.pianerottolo.local', v_segreto);
      insert into profili (user_id, ruolo, nome, codice) values (v_user, 'residente', v_nome, v_codice);
      insert into residenze (user_id, palazzina_id) select distinct v_user, x from unnest(p_palazzine) x;
      return query select v_user, v_codice, v_segreto;
      return;
    exception when unique_violation then
      -- Un collega ha preso lo stesso codice nello stesso istante: si prova il numero dopo.
    end;
  end loop;
  raise exception 'ci sono già 99 residenti con il cognome %', v_base using errcode = '23505';
end;
$$;

revoke execute on function crea_utente_auth(text, text) from public, anon, authenticated;
revoke execute on function crea_residente(text, uuid[]) from public, anon;
grant execute on function crea_residente(text, uuid[]) to authenticated;

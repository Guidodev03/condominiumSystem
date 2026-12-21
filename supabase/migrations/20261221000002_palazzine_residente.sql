-- Trasloco o seconda casa: lo studio cambia le palazzine di un residente.
-- Si manda l'elenco completo e il database lo sostituisce tutto insieme: o tutte o nessuna.
-- Le segnalazioni già inviate restano sue anche se lascia la palazzina.
create function imposta_palazzine(p_user uuid, p_palazzine uuid[]) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not es_staff() then
    raise exception 'solo lo studio può cambiare le palazzine di un residente' using errcode = '42501';
  end if;
  if not exists (select 1 from profili where user_id = p_user and ruolo = 'residente') then
    raise exception 'utente non trovato o non residente' using errcode = 'P0002';
  end if;
  -- Senza palazzine un residente entrerebbe nell'app senza vedere niente.
  if coalesce(cardinality(p_palazzine), 0) = 0
     or exists (select 1 from unnest(p_palazzine) x where x not in (select p.id from palazzine p)) then
    raise exception 'scegli almeno una palazzina' using errcode = '22023';
  end if;

  delete from residenze r where r.user_id = p_user and r.palazzina_id <> all (p_palazzine);
  insert into residenze (user_id, palazzina_id)
    select distinct p_user, x from unnest(p_palazzine) x
    on conflict do nothing;
end;
$$;

revoke execute on function imposta_palazzine(uuid, uuid[]) from public, anon;
grant execute on function imposta_palazzine(uuid, uuid[]) to authenticated;

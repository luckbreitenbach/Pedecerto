begin;

-- Converte os WhatsApps existentes antes de aplicar a restricao de formato.
do $$
declare
  registro record;
  digitos text;
  local_numero text;
  convertido text;
  ddd integer;
begin
  for registro in
    select id, whatsapp
    from public.padarias
    where whatsapp is not null
  loop
    digitos := regexp_replace(coalesce(registro.whatsapp, ''), '\D', '', 'g');
    digitos := ltrim(digitos, '0');

    if digitos like '55%' and char_length(digitos) >= 12 then
      digitos := substring(digitos from 3);
    end if;

    convertido := null;
    if char_length(digitos) in (10, 11) then
      ddd := substring(digitos from 1 for 2)::integer;
      local_numero := substring(digitos from 3);

      if ddd between 11 and 99
         and (
           (char_length(local_numero) = 9 and local_numero like '9%')
           or (char_length(local_numero) = 8 and local_numero not like '9%')
         )
         and local_numero !~ '^([0-9])\1+$'
      then
        convertido := '55' || digitos;
      end if;
    end if;

    if convertido is null then
      raise notice 'WHATSAPP_INVALIDO_NULADO: padaria_id=% valor_original=%',
        registro.id, registro.whatsapp;
    end if;

    update public.padarias
    set whatsapp = convertido
    where id = registro.id;
  end loop;
end;
$$;

alter table public.padarias
  drop constraint if exists padarias_whatsapp_formato_check;

alter table public.padarias
  add constraint padarias_whatsapp_formato_check
  check (
    whatsapp is null
    or (
      whatsapp ~ '^55[0-9]{10,11}$'
      and char_length(whatsapp) in (12, 13)
      and substring(whatsapp from 3 for 2)::integer between 11 and 99
      and (
        (
          char_length(whatsapp) = 13
          and substring(whatsapp from 5 for 1) = '9'
        )
        or (
          char_length(whatsapp) = 12
        )
      )
    )
  );

-- Mantem a politica existente de dono, mas remove qualquer UPDATE amplo.
drop policy if exists "Dono pode atualizar sua padaria"
  on public.padarias;

create policy "Dono pode atualizar sua padaria"
  on public.padarias for update
  to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

revoke update on table public.padarias from authenticated;
grant update (nome, whatsapp) on table public.padarias to authenticated;

commit;

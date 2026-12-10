-- Execute no SQL Editor depois de criar o usuário B no painel de Authentication.
-- Substitua 'usuario-b-teste@exemplo.com' pelo e-mail real do usuário B.

do $$
declare
  usuario_b uuid;
  padaria_b uuid;
begin
  select id into usuario_b
  from auth.users
  where email = 'usuario-b-teste@exemplo.com';

  if usuario_b is null then
    raise exception 'Usuário B não encontrado. Substitua o marcador pelo e-mail criado no Auth.';
  end if;

  insert into public.padarias (nome, slug, whatsapp, owner_id)
  values (
    'Padaria Isolamento Teste',
    'teste-isolamento',
    null,
    usuario_b
  )
  on conflict (slug) do update
  set nome = excluded.nome,
      owner_id = excluded.owner_id
  returning id into padaria_b;

  if padaria_b is null then
    select id into padaria_b
    from public.padarias
    where slug = 'teste-isolamento';
  end if;

  if not exists (
    select 1
    from public.produtos
    where padaria_id = padaria_b
      and nome = 'Produto Isolamento'
  ) then
    insert into public.produtos (
      padaria_id,
      nome,
      categoria,
      rendimento,
      passo,
      preco,
      ativo
    )
    values (
      padaria_b,
      'Produto Isolamento',
      'salgado',
      10,
      1,
      25,
      true
    );
  end if;

  insert into public.regras_consumo (
    padaria_id,
    tipo_evento,
    categoria,
    fator_adulto_sem_refeicao,
    fator_adulto_com_refeicao
  )
  values (
    padaria_b,
    'teste',
    'salgado',
    10,
    5
  )
  on conflict do nothing;
end $$;

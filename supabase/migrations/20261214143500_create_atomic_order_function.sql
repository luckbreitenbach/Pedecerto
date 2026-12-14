create or replace function public.criar_orcamento(
  p_id uuid,
  p_slug text,
  p_tipo_evento text,
  p_adultos integer,
  p_criancas integer,
  p_com_refeicao boolean,
  p_nome text,
  p_contato text,
  p_itens jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_padaria_id uuid;
  v_nome text;
  v_contato text;
  v_tipo_evento text;
  v_quantidade_itens integer;
  v_indice integer;
  v_elemento jsonb;
  v_produto_id uuid;
  v_quantidade numeric;
  v_preco numeric;
  v_subtotal numeric;
  v_total numeric := 0;
  v_produtos uuid[] := '{}';
begin
  if p_id is null then
    raise exception using
      errcode = 'P1000',
      message = 'O identificador do orçamento é obrigatório.';
  end if;

  if exists (
    select 1
    from public.orcamentos o
    where o.id = p_id
  ) then
    raise exception using
      errcode = '23505',
      message = 'Já existe um orçamento com este identificador.';
  end if;

  select p.id
  into v_padaria_id
  from public.padarias p
  where p.slug = pg_catalog.btrim(coalesce(p_slug, ''));

  if v_padaria_id is null then
    raise exception using
      errcode = 'P1001',
      message = 'Padaria não encontrada.';
  end if;

  v_tipo_evento := pg_catalog.btrim(coalesce(p_tipo_evento, ''));
  if not exists (
    select 1
    from public.regras_consumo r
    where r.padaria_id = v_padaria_id
      and r.tipo_evento = v_tipo_evento
  ) then
    raise exception using
      errcode = 'P1002',
      message = 'Tipo de evento inexistente para esta padaria.';
  end if;

  if p_adultos is null
     or p_criancas is null
     or p_adultos < 0
     or p_adultos > 10000
     or p_criancas < 0
     or p_criancas > 10000
     or p_adultos + p_criancas < 1 then
    raise exception using
      errcode = 'P1003',
      message = 'Informe adultos e crianças entre 0 e 10000, com pelo menos 1 convidado.';
  end if;

  v_nome := pg_catalog.btrim(coalesce(p_nome, ''));
  if pg_catalog.char_length(v_nome) < 2
     or pg_catalog.char_length(v_nome) > 120 then
    raise exception using
      errcode = 'P1004',
      message = 'O nome deve ter entre 2 e 120 caracteres.';
  end if;

  v_contato := pg_catalog.btrim(coalesce(p_contato, ''));
  if pg_catalog.char_length(v_contato) < 5
     or pg_catalog.char_length(v_contato) > 120 then
    raise exception using
      errcode = 'P1005',
      message = 'O contato deve ter entre 5 e 120 caracteres.';
  end if;

  if p_itens is null
     or pg_catalog.jsonb_typeof(p_itens) <> 'array' then
    raise exception using
      errcode = 'P1006',
      message = 'Os itens devem ser enviados em uma lista.';
  end if;

  v_quantidade_itens := pg_catalog.jsonb_array_length(p_itens);
  if v_quantidade_itens < 1 or v_quantidade_itens > 50 then
    raise exception using
      errcode = 'P1006',
      message = 'A lista de itens deve ter entre 1 e 50 produtos.';
  end if;

  for v_indice in 0 .. v_quantidade_itens - 1 loop
    v_elemento := p_itens -> v_indice;

    if pg_catalog.jsonb_typeof(v_elemento) <> 'object'
       or v_elemento -> 'produto_id' is null
       or v_elemento -> 'quantidade' is null
       or pg_catalog.jsonb_typeof(v_elemento -> 'quantidade') <> 'number' then
      raise exception using
        errcode = 'P1007',
        message = 'Cada item deve informar produto_id e uma quantidade válida.';
    end if;

    begin
      v_produto_id := (v_elemento ->> 'produto_id')::uuid;
    exception
      when invalid_text_representation then
        raise exception using
          errcode = 'P1008',
          message = 'Produto inválido.';
    end;

    begin
      v_quantidade := (v_elemento ->> 'quantidade')::numeric;
    exception
      when invalid_text_representation then
        raise exception using
          errcode = 'P1007',
          message = 'Quantidade inválida.';
    end;

    if v_quantidade is null
       or v_quantidade <= 0
       or v_quantidade > 9999
       or v_quantidade = 'NaN'::numeric
       or v_quantidade = 'Infinity'::numeric
       or v_quantidade = '-Infinity'::numeric then
      raise exception using
        errcode = 'P1007',
        message = 'Cada quantidade deve ser maior que 0 e até 9999.';
    end if;

    if v_produto_id = any(v_produtos) then
      raise exception using
        errcode = 'P1009',
        message = 'Não repita produtos na lista.';
    end if;
    v_produtos := pg_catalog.array_append(v_produtos, v_produto_id);

    select pr.preco
    into v_preco
    from public.produtos pr
    where pr.id = v_produto_id
      and pr.padaria_id = v_padaria_id
      and pr.ativo = true;

    if v_preco is null then
      raise exception using
        errcode = 'P1008',
        message = 'Produto inexistente, inativo ou de outra padaria.';
    end if;

    v_subtotal := pg_catalog.round(v_quantidade * v_preco, 2);
    v_total := v_total + v_subtotal;
  end loop;

  v_total := pg_catalog.round(v_total, 2);

  insert into public.orcamentos (
    id,
    padaria_id,
    tipo_evento,
    adultos,
    criancas,
    com_refeicao,
    total,
    nome_cliente,
    contato_cliente
  )
  values (
    p_id,
    v_padaria_id,
    v_tipo_evento,
    p_adultos,
    p_criancas,
    coalesce(p_com_refeicao, false),
    v_total,
    v_nome,
    v_contato
  );

  for v_indice in 0 .. v_quantidade_itens - 1 loop
    v_elemento := p_itens -> v_indice;
    v_produto_id := (v_elemento ->> 'produto_id')::uuid;
    v_quantidade := (v_elemento ->> 'quantidade')::numeric;

    select pg_catalog.round(v_quantidade * pr.preco, 2)
    into v_subtotal
    from public.produtos pr
    where pr.id = v_produto_id
      and pr.padaria_id = v_padaria_id
      and pr.ativo = true;

    insert into public.itens_orcamento (
      orcamento_id,
      produto_id,
      quantidade,
      subtotal
    )
    values (
      p_id,
      v_produto_id,
      v_quantidade,
      v_subtotal
    );
  end loop;
end;
$$;

revoke all on function public.criar_orcamento(
  uuid,
  text,
  text,
  integer,
  integer,
  boolean,
  text,
  text,
  jsonb
) from public;

grant execute on function public.criar_orcamento(
  uuid,
  text,
  text,
  integer,
  integer,
  boolean,
  text,
  text,
  jsonb
) to anon, authenticated;

drop policy if exists "Publico pode inserir orcamentos"
  on public.orcamentos;

drop policy if exists "Publico pode inserir itens de orcamento"
  on public.itens_orcamento;

drop policy if exists "Publico pode inserir itens validos"
  on public.itens_orcamento;

drop policy if exists "Publico pode inserir itens validos de orcamento"
  on public.itens_orcamento;

revoke insert on table public.orcamentos
  from anon, authenticated;

revoke insert on table public.itens_orcamento
  from anon, authenticated;

drop function if exists private.item_orcamento_valido(uuid, uuid) cascade;
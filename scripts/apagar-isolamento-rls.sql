-- Execute no SQL Editor para remover todos os dados de isolamento.

delete from public.itens_orcamento
where orcamento_id in (
  select id
  from public.orcamentos
  where nome_cliente = 'TESTE-ISOLAMENTO'
     or padaria_id in (
       select id
       from public.padarias
       where slug = 'teste-isolamento'
     )
);

delete from public.orcamentos
where nome_cliente = 'TESTE-ISOLAMENTO';
delete from public.orcamentos
where padaria_id in (
  select id
  from public.padarias
  where slug = 'teste-isolamento'
);

delete from public.regras_consumo
where padaria_id in (
  select id
  from public.padarias
  where slug = 'teste-isolamento'
);

delete from public.produtos
where padaria_id in (
  select id
  from public.padarias
  where slug = 'teste-isolamento'
);

delete from public.padarias
where slug = 'teste-isolamento';

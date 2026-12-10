-- Proposta SQL. Não aplicar automaticamente.
-- Requer que private.item_orcamento_valido seja criada antes da policy.

create schema if not exists private;

create or replace function private.item_orcamento_valido(
  p_orcamento_id uuid,
  p_produto_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = private, public
as $$
  select exists (
    select 1
    from public.orcamentos o
    join public.produtos p on p.id = p_produto_id
    where o.id = p_orcamento_id
      and o.padaria_id = p.padaria_id
  );
$$;

revoke all on function private.item_orcamento_valido(uuid, uuid) from public;
grant execute on function private.item_orcamento_valido(uuid, uuid)
  to anon, authenticated;

drop policy if exists "Publico pode inserir itens de orcamento"
  on public.itens_orcamento;

create policy "Publico pode inserir itens validos de orcamento"
  on public.itens_orcamento for insert
  to anon, authenticated
  with check (
    private.item_orcamento_valido(
      itens_orcamento.orcamento_id,
      itens_orcamento.produto_id
    )
  );

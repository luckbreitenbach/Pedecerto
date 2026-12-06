create table public.padarias (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  slug text not null unique,
  whatsapp text,
  owner_id uuid not null references auth.users (id)
);

create table public.produtos (
  id uuid primary key default gen_random_uuid(),
  padaria_id uuid not null references public.padarias (id),
  nome text not null,
  categoria text not null check (categoria in ('salgado', 'doce', 'bolo', 'bebida')),
  rendimento numeric(12, 3) not null check (rendimento > 0),
  passo numeric(12, 3) not null check (passo > 0),
  preco numeric(12, 2) not null check (preco >= 0),
  ativo boolean not null default true
);

create table public.regras_consumo (
  id uuid primary key default gen_random_uuid(),
  padaria_id uuid not null references public.padarias (id),
  tipo_evento text not null,
  categoria text not null check (categoria in ('salgado', 'doce', 'bolo', 'bebida')),
  fator_adulto_sem_refeicao numeric(12, 3) not null check (fator_adulto_sem_refeicao >= 0),
  fator_adulto_com_refeicao numeric(12, 3) not null check (fator_adulto_com_refeicao >= 0),
  constraint regras_consumo_padaria_evento_categoria_key
    unique (padaria_id, tipo_evento, categoria)
);

create table public.orcamentos (
  id uuid primary key default gen_random_uuid(),
  padaria_id uuid not null references public.padarias (id),
  tipo_evento text not null,
  adultos integer not null check (adultos >= 0),
  criancas integer not null check (criancas >= 0),
  com_refeicao boolean not null default false,
  total numeric(12, 2) not null default 0 check (total >= 0),
  nome_cliente text not null,
  contato_cliente text not null,
  criado_em timestamptz not null default now()
);

create table public.itens_orcamento (
  id uuid primary key default gen_random_uuid(),
  orcamento_id uuid not null references public.orcamentos (id),
  produto_id uuid not null references public.produtos (id),
  quantidade numeric(12, 3) not null check (quantidade > 0),
  subtotal numeric(12, 2) not null check (subtotal >= 0)
);

create index produtos_padaria_id_idx on public.produtos (padaria_id);
create index regras_consumo_padaria_id_idx on public.regras_consumo (padaria_id);
create index orcamentos_padaria_criado_em_idx
  on public.orcamentos (padaria_id, criado_em desc);
create index itens_orcamento_orcamento_id_idx
  on public.itens_orcamento (orcamento_id);

alter table public.padarias enable row level security;
alter table public.produtos enable row level security;
alter table public.regras_consumo enable row level security;
alter table public.orcamentos enable row level security;
alter table public.itens_orcamento enable row level security;

create policy "Leitura publica de padarias"
  on public.padarias for select
  to anon, authenticated
  using (true);

create policy "Dono pode atualizar sua padaria"
  on public.padarias for update
  to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

create policy "Leitura publica de produtos"
  on public.produtos for select
  to anon, authenticated
  using (true);

create policy "Dono tem acesso total aos produtos"
  on public.produtos for all
  to authenticated
  using (
    exists (
      select 1
      from public.padarias p
      where p.id = produtos.padaria_id
        and p.owner_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1
      from public.padarias p
      where p.id = produtos.padaria_id
        and p.owner_id = (select auth.uid())
    )
  );

create policy "Leitura publica de regras de consumo"
  on public.regras_consumo for select
  to anon, authenticated
  using (true);

create policy "Dono tem acesso total as regras de consumo"
  on public.regras_consumo for all
  to authenticated
  using (
    exists (
      select 1
      from public.padarias p
      where p.id = regras_consumo.padaria_id
        and p.owner_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1
      from public.padarias p
      where p.id = regras_consumo.padaria_id
        and p.owner_id = (select auth.uid())
    )
  );

create policy "Publico pode inserir orcamentos"
  on public.orcamentos for insert
  to anon, authenticated
  with check (true);

create policy "Dono pode ler orcamentos da padaria"
  on public.orcamentos for select
  to authenticated
  using (
    exists (
      select 1
      from public.padarias p
      where p.id = orcamentos.padaria_id
        and p.owner_id = (select auth.uid())
    )
  );

create policy "Publico pode inserir itens de orcamento"
  on public.itens_orcamento for insert
  to anon, authenticated
  with check (true);

create policy "Dono pode ler itens dos orcamentos da padaria"
  on public.itens_orcamento for select
  to authenticated
  using (
    exists (
      select 1
      from public.orcamentos o
      join public.padarias p on p.id = o.padaria_id
      where o.id = itens_orcamento.orcamento_id
        and p.owner_id = (select auth.uid())
    )
  );

grant select on public.padarias, public.produtos, public.regras_consumo
  to anon, authenticated;
grant update on public.padarias to authenticated;
grant insert, update, delete on public.produtos, public.regras_consumo
  to authenticated;
grant insert on public.orcamentos, public.itens_orcamento
  to anon, authenticated;
grant select on public.orcamentos, public.itens_orcamento
  to authenticated;

-- Os fatores de consumo são estimativas iniciais a validar com a padaria.

with novos_produtos (
  nome,
  categoria,
  rendimento,
  passo,
  preco
) as (
  values
    ('coxinha', 'salgado', 100::numeric, 0.5::numeric, 90::numeric),
    ('risole de carne', 'salgado', 100::numeric, 0.5::numeric, 95::numeric),
    ('pastel de forno', 'salgado', 100::numeric, 0.5::numeric, 85::numeric),
    ('bolinha de queijo', 'salgado', 100::numeric, 0.5::numeric, 100::numeric),
    ('empada', 'salgado', 100::numeric, 0.5::numeric, 110::numeric),
    ('brigadeiro', 'doce', 100::numeric, 0.5::numeric, 110::numeric),
    ('beijinho', 'doce', 100::numeric, 0.5::numeric, 100::numeric),
    ('cajuzinho', 'doce', 100::numeric, 0.5::numeric, 100::numeric),
    ('olho de sogra', 'doce', 100::numeric, 0.5::numeric, 130::numeric),
    ('bolo de chocolate', 'bolo', 10::numeric, 1::numeric, 130::numeric),
    ('bolo de morango', 'bolo', 10::numeric, 1::numeric, 120::numeric),
    ('torta de limão', 'bolo', 10::numeric, 1::numeric, 110::numeric),
    ('torta holandesa', 'bolo', 10::numeric, 1::numeric, 130::numeric),
    ('refrigerante 2L', 'bebida', 4::numeric, 1::numeric, 12::numeric),
    ('suco 1L', 'bebida', 2::numeric, 1::numeric, 10::numeric),
    ('água 1,5L', 'bebida', 3::numeric, 1::numeric, 6::numeric)
)
insert into public.produtos (
  padaria_id,
  nome,
  categoria,
  rendimento,
  passo,
  preco,
  ativo
)
select
  p.id,
  np.nome,
  np.categoria,
  np.rendimento,
  np.passo,
  np.preco,
  true
from public.padarias p
cross join novos_produtos np
where p.slug = 'piloto'
  and not exists (
    select 1
    from public.produtos existente
    where existente.padaria_id = p.id
      and lower(btrim(existente.nome)) = lower(btrim(np.nome))
  );

insert into public.regras_consumo (
  padaria_id,
  tipo_evento,
  categoria,
  fator_adulto_sem_refeicao,
  fator_adulto_com_refeicao
)
select
  p.id,
  regras.tipo_evento,
  regras.categoria,
  regras.fator_adulto_sem_refeicao,
  regras.fator_adulto_com_refeicao
from public.padarias p
cross join (
  values
    ('casamento', 'salgado', 12::numeric, 5::numeric),
    ('casamento', 'doce', 6::numeric, 4::numeric),
    ('casamento', 'bolo', 1::numeric, 1::numeric),
    ('casamento', 'bebida', 2::numeric, 2::numeric),
    ('reuniao', 'salgado', 6::numeric, 3::numeric),
    ('reuniao', 'doce', 2::numeric, 1::numeric),
    ('reuniao', 'bolo', 0.5::numeric, 0.5::numeric),
    ('reuniao', 'bebida', 2::numeric, 2::numeric),
    ('festa_infantil', 'salgado', 15::numeric, 6::numeric),
    ('festa_infantil', 'doce', 6::numeric, 4::numeric),
    ('festa_infantil', 'bolo', 1::numeric, 1::numeric),
    ('festa_infantil', 'bebida', 2::numeric, 2::numeric)
) as regras (
  tipo_evento,
  categoria,
  fator_adulto_sem_refeicao,
  fator_adulto_com_refeicao
)
where p.slug = 'piloto'
on conflict (padaria_id, tipo_evento, categoria) do nothing;

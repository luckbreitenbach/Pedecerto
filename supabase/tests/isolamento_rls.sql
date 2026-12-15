-- TESTE DE ISOLAMENTO RLS
-- Execute este arquivo inteiro uma vez no SQL Editor do Supabase.
-- Tudo ocorre em uma unica transacao BEGIN/ROLLBACK. No final, todos os dados
-- criados com o prefixo "TESTE-ISOLAMENTO" sao descartados pelo ROLLBACK.

BEGIN;

DROP TABLE IF EXISTS pg_temp.isolamento_resultados;
CREATE TEMP TABLE pg_temp.isolamento_resultados (
  ordem integer NOT NULL,
  teste text NOT NULL,
  resultado text NOT NULL
);

DO $$
DECLARE
  padaria_a uuid;
  padaria_b uuid;
  owner_a uuid;
  owner_b uuid;
  produto_a uuid := gen_random_uuid();
  produto_b uuid := gen_random_uuid();
  produto_a_novo uuid := gen_random_uuid();
  regra_a uuid := gen_random_uuid();
  regra_b uuid := gen_random_uuid();
  regra_owner_a uuid := gen_random_uuid();
  orcamento_id uuid := gen_random_uuid();
  item_id uuid := gen_random_uuid();
  rc integer;
  rc2 integer;
  desativacao integer;
  existe boolean;
  total_servidor numeric;
BEGIN
  SELECT id, owner_id INTO padaria_a, owner_a
  FROM public.padarias
  WHERE slug = 'piloto';

  IF padaria_a IS NULL THEN
    RAISE NOTICE 'NÃO EXECUTADO: falta a padaria piloto';
    RETURN;
  END IF;

  SELECT id, owner_id INTO padaria_b, owner_b
  FROM public.padarias
  WHERE slug = 'teste-isolamento';

  IF padaria_b IS NULL THEN
    RAISE NOTICE 'NÃO EXECUTADO: falta a padaria teste-isolamento';
    RETURN;
  END IF;

  -- Dados auxiliares do teste, todos com prefixo TESTE-ISOLAMENTO.
  INSERT INTO public.produtos
    (id, padaria_id, nome, categoria, rendimento, passo, preco, ativo)
  VALUES
    (produto_a, padaria_a, 'TESTE-ISOLAMENTO Produto A',
     'salgado', 10, 1, 10, true),
    (produto_b, padaria_b, 'TESTE-ISOLAMENTO Produto B',
     'salgado', 10, 1, 10, true);

  INSERT INTO public.regras_consumo
    (id, padaria_id, tipo_evento, categoria,
     fator_adulto_sem_refeicao, fator_adulto_com_refeicao)
  VALUES
    (regra_a, padaria_a, 'TESTE-ISOLAMENTO evento A', 'salgado', 1, 1),
    (regra_b, padaria_b, 'TESTE-ISOLAMENTO evento B', 'salgado', 1, 1);

  -- 1. Anonimo insere orcamento completo pela funcao atomica.
  SET LOCAL ROLE anon;
  PERFORM set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', '', 'role', 'anon')::text,
    true
  );
  BEGIN
    PERFORM public.criar_orcamento(
      orcamento_id,
      'piloto',
      'TESTE-ISOLAMENTO evento A',
      10,
      2,
      false,
      'TESTE-ISOLAMENTO Cliente',
      'TESTE-ISOLAMENTO contato',
      jsonb_build_array(
        jsonb_build_object(
          'produto_id', produto_a,
          'quantidade', 2,
          'preco', 999,
          'subtotal', 999
        )
      )
    );
    SELECT EXISTS (
      SELECT 1
      FROM public.orcamentos
      WHERE id = orcamento_id
    ) INTO existe;
    rc := case when existe then 1 else 0 end;
    SELECT EXISTS (
      SELECT 1
      FROM public.itens_orcamento
      WHERE orcamento_id = orcamento_id
    ) INTO existe;
    rc2 := case when existe then 1 else 0 end;
    RESET ROLE;

    INSERT INTO pg_temp.isolamento_resultados
    VALUES (
      1,
      'Anonimo insere orcamento valido e item valido',
      CASE WHEN rc = 1 AND rc2 = 1
           THEN 'PASSOU'
           ELSE 'FALHOU: orcamento=' || rc || ', item=' || rc2
      END
    );
  EXCEPTION WHEN OTHERS THEN
    RESET ROLE;
    INSERT INTO pg_temp.isolamento_resultados
    VALUES (
      1,
      'Anonimo insere orcamento valido e item valido',
      'FALHOU: ' || SQLSTATE || ' ' || SQLERRM
    );
  END;

  -- 2. Anonimo nao insere item misturando padarias.
  SET LOCAL ROLE anon;
  PERFORM set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', '', 'role', 'anon')::text,
    true
  );
  BEGIN
    INSERT INTO public.itens_orcamento
      (id, orcamento_id, produto_id, quantidade, subtotal)
    VALUES
      (gen_random_uuid(), orcamento_id, produto_b, 1, 10);
    GET DIAGNOSTICS rc = ROW_COUNT;
    RESET ROLE;
    INSERT INTO pg_temp.isolamento_resultados
    VALUES (
      2,
      'Anonimo nao insere item misturando padarias',
      CASE WHEN rc = 0
           THEN 'PASSOU'
           ELSE 'FALHOU: insert afetou ' || rc || ' linha(s)'
      END
    );
  EXCEPTION WHEN SQLSTATE '42501' THEN
    RESET ROLE;
    INSERT INTO pg_temp.isolamento_resultados
    VALUES (
      2, 'Anonimo nao insere item misturando padarias', 'PASSOU'
    );
  WHEN OTHERS THEN
    RESET ROLE;
    INSERT INTO pg_temp.isolamento_resultados
    VALUES (
      2, 'Anonimo nao insere item misturando padarias',
      'FALHOU: ' || SQLSTATE || ' ' || SQLERRM
    );
  END;

  -- 3. Anonimo nao insere produto, regra ou padaria.
  SET LOCAL ROLE anon;
  PERFORM set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', '', 'role', 'anon')::text,
    true
  );
  BEGIN
    INSERT INTO public.produtos
      (id, padaria_id, nome, categoria, rendimento, passo, preco, ativo)
    VALUES
      (gen_random_uuid(), padaria_a, 'TESTE-ISOLAMENTO Produto anonimo',
       'doce', 10, 1, 10, true);
    GET DIAGNOSTICS rc = ROW_COUNT;
    RESET ROLE;
    INSERT INTO pg_temp.isolamento_resultados
    VALUES (
      3, 'Anonimo nao insere produto',
      CASE WHEN rc = 0 THEN 'PASSOU'
           ELSE 'FALHOU: insert afetou ' || rc || ' linha(s)'
      END
    );
  EXCEPTION WHEN SQLSTATE '42501' THEN
    RESET ROLE;
    INSERT INTO pg_temp.isolamento_resultados
    VALUES (3, 'Anonimo nao insere produto', 'PASSOU');
  WHEN OTHERS THEN
    RESET ROLE;
    INSERT INTO pg_temp.isolamento_resultados
    VALUES (
      3, 'Anonimo nao insere produto',
      'FALHOU: ' || SQLSTATE || ' ' || SQLERRM
    );
  END;

  SET LOCAL ROLE anon;
  PERFORM set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', '', 'role', 'anon')::text,
    true
  );
  BEGIN
    INSERT INTO public.regras_consumo
      (id, padaria_id, tipo_evento, categoria,
       fator_adulto_sem_refeicao, fator_adulto_com_refeicao)
    VALUES
      (gen_random_uuid(), padaria_a, 'TESTE-ISOLAMENTO regra anonima',
       'doce', 1, 1);
    GET DIAGNOSTICS rc = ROW_COUNT;
    RESET ROLE;
    INSERT INTO pg_temp.isolamento_resultados
    VALUES (
      4, 'Anonimo nao insere regra',
      CASE WHEN rc = 0 THEN 'PASSOU'
           ELSE 'FALHOU: insert afetou ' || rc || ' linha(s)'
      END
    );
  EXCEPTION WHEN SQLSTATE '42501' THEN
    RESET ROLE;
    INSERT INTO pg_temp.isolamento_resultados
    VALUES (4, 'Anonimo nao insere regra', 'PASSOU');
  WHEN OTHERS THEN
    RESET ROLE;
    INSERT INTO pg_temp.isolamento_resultados
    VALUES (
      4, 'Anonimo nao insere regra',
      'FALHOU: ' || SQLSTATE || ' ' || SQLERRM
    );
  END;

  SET LOCAL ROLE anon;
  PERFORM set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', '', 'role', 'anon')::text,
    true
  );
  BEGIN
    INSERT INTO public.padarias
      (id, nome, slug, whatsapp, owner_id)
    VALUES
      (gen_random_uuid(), 'TESTE-ISOLAMENTO Padaria anonima',
       'TESTE-ISOLAMENTO-anonima', null, owner_a);
    GET DIAGNOSTICS rc = ROW_COUNT;
    RESET ROLE;
    INSERT INTO pg_temp.isolamento_resultados
    VALUES (
      5, 'Anonimo nao insere padaria',
      CASE WHEN rc = 0 THEN 'PASSOU'
           ELSE 'FALHOU: insert afetou ' || rc || ' linha(s)'
      END
    );
  EXCEPTION WHEN SQLSTATE '42501' THEN
    RESET ROLE;
    INSERT INTO pg_temp.isolamento_resultados
    VALUES (5, 'Anonimo nao insere padaria', 'PASSOU');
  WHEN OTHERS THEN
    RESET ROLE;
    INSERT INTO pg_temp.isolamento_resultados
    VALUES (
      5, 'Anonimo nao insere padaria',
      'FALHOU: ' || SQLSTATE || ' ' || SQLERRM
    );
  END;

  -- 4. Anonimo nao altera nem apaga produtos, regras ou padarias.
  SET LOCAL ROLE anon;
  PERFORM set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', '', 'role', 'anon')::text,
    true
  );
  BEGIN
    UPDATE public.produtos
    SET nome = 'TESTE-ISOLAMENTO Produto alterado por anonimo'
    WHERE id = produto_a;
    GET DIAGNOSTICS rc = ROW_COUNT;
  EXCEPTION WHEN SQLSTATE '42501' THEN
    rc := 0;
  WHEN OTHERS THEN
    rc := -1;
  END;
  RESET ROLE;
  INSERT INTO pg_temp.isolamento_resultados
  VALUES (
    6, 'Anonimo nao altera produto',
    CASE WHEN rc = 0 THEN 'PASSOU'
         ELSE 'FALHOU: update afetou ' || rc || ' linha(s)'
    END
  );

  SET LOCAL ROLE anon;
  PERFORM set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', '', 'role', 'anon')::text,
    true
  );
  BEGIN
    DELETE FROM public.produtos WHERE id = produto_a;
    GET DIAGNOSTICS rc = ROW_COUNT;
  EXCEPTION WHEN SQLSTATE '42501' THEN
    rc := 0;
  WHEN OTHERS THEN
    rc := -1;
  END;
  RESET ROLE;
  INSERT INTO pg_temp.isolamento_resultados
  VALUES (
    7, 'Anonimo nao apaga produto',
    CASE WHEN rc = 0 THEN 'PASSOU'
         ELSE 'FALHOU: delete afetou ' || rc || ' linha(s)'
    END
  );

  SET LOCAL ROLE anon;
  PERFORM set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', '', 'role', 'anon')::text,
    true
  );
  BEGIN
    UPDATE public.regras_consumo
    SET fator_adulto_sem_refeicao = 999
    WHERE id = regra_a;
    GET DIAGNOSTICS rc = ROW_COUNT;
  EXCEPTION WHEN SQLSTATE '42501' THEN
    rc := 0;
  WHEN OTHERS THEN
    rc := -1;
  END;
  RESET ROLE;
  INSERT INTO pg_temp.isolamento_resultados
  VALUES (
    8, 'Anonimo nao altera regra',
    CASE WHEN rc = 0 THEN 'PASSOU'
         ELSE 'FALHOU: update afetou ' || rc || ' linha(s)'
    END
  );

  SET LOCAL ROLE anon;
  PERFORM set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', '', 'role', 'anon')::text,
    true
  );
  BEGIN
    DELETE FROM public.regras_consumo WHERE id = regra_a;
    GET DIAGNOSTICS rc = ROW_COUNT;
  EXCEPTION WHEN SQLSTATE '42501' THEN
    rc := 0;
  WHEN OTHERS THEN
    rc := -1;
  END;
  RESET ROLE;
  INSERT INTO pg_temp.isolamento_resultados
  VALUES (
    9, 'Anonimo nao apaga regra',
    CASE WHEN rc = 0 THEN 'PASSOU'
         ELSE 'FALHOU: delete afetou ' || rc || ' linha(s)'
    END
  );

  SET LOCAL ROLE anon;
  PERFORM set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', '', 'role', 'anon')::text,
    true
  );
  BEGIN
    UPDATE public.padarias
    SET nome = 'TESTE-ISOLAMENTO Padaria alterada por anonimo'
    WHERE id = padaria_a;
    GET DIAGNOSTICS rc = ROW_COUNT;
  EXCEPTION WHEN SQLSTATE '42501' THEN
    rc := 0;
  WHEN OTHERS THEN
    rc := -1;
  END;
  RESET ROLE;
  INSERT INTO pg_temp.isolamento_resultados
  VALUES (
    10, 'Anonimo nao altera padaria',
    CASE WHEN rc = 0 THEN 'PASSOU'
         ELSE 'FALHOU: update afetou ' || rc || ' linha(s)'
    END
  );

  SET LOCAL ROLE anon;
  PERFORM set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', '', 'role', 'anon')::text,
    true
  );
  BEGIN
    DELETE FROM public.padarias WHERE id = padaria_a;
    GET DIAGNOSTICS rc = ROW_COUNT;
  EXCEPTION WHEN SQLSTATE '42501' THEN
    rc := 0;
  WHEN OTHERS THEN
    rc := -1;
  END;
  RESET ROLE;
  INSERT INTO pg_temp.isolamento_resultados
  VALUES (
    11, 'Anonimo nao apaga padaria',
    CASE WHEN rc = 0 THEN 'PASSOU'
         ELSE 'FALHOU: delete afetou ' || rc || ' linha(s)'
    END
  );

  -- 5. Anonimo nao le orcamentos nem itens.
  SET LOCAL ROLE anon;
  PERFORM set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', '', 'role', 'anon')::text,
    true
  );
  SELECT EXISTS (
    SELECT 1 FROM public.orcamentos WHERE id = orcamento_id
  ) INTO existe;
  RESET ROLE;

  INSERT INTO pg_temp.isolamento_resultados
  VALUES (
    12, 'Anonimo nao le orcamentos',
    CASE WHEN NOT existe THEN 'PASSOU'
         ELSE 'FALHOU: orcamento ficou visivel'
    END
  );

  SET LOCAL ROLE anon;
  PERFORM set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', '', 'role', 'anon')::text,
    true
  );
  SELECT EXISTS (
    SELECT 1 FROM public.itens_orcamento WHERE id = item_id
  ) INTO existe;
  RESET ROLE;
  INSERT INTO pg_temp.isolamento_resultados
  VALUES (
    13, 'Anonimo nao le itens',
    CASE WHEN NOT existe THEN 'PASSOU'
         ELSE 'FALHOU: item ficou visivel'
    END
  );

  -- 6. Usuario B nao le orcamentos nem itens da padaria A.
  SET LOCAL ROLE authenticated;
  PERFORM set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', owner_b::text, 'role', 'authenticated')::text,
    true
  );
  SELECT EXISTS (
    SELECT 1 FROM public.orcamentos WHERE id = orcamento_id
  ) INTO existe;
  RESET ROLE;
  INSERT INTO pg_temp.isolamento_resultados
  VALUES (
    14, 'Usuario B nao le orcamentos da padaria A',
    CASE WHEN NOT existe THEN 'PASSOU'
         ELSE 'FALHOU: orcamento ficou visivel'
    END
  );

  SET LOCAL ROLE authenticated;
  PERFORM set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', owner_b::text, 'role', 'authenticated')::text,
    true
  );
  SELECT EXISTS (
    SELECT 1 FROM public.itens_orcamento WHERE id = item_id
  ) INTO existe;
  RESET ROLE;
  INSERT INTO pg_temp.isolamento_resultados
  VALUES (
    15, 'Usuario B nao le itens da padaria A',
    CASE WHEN NOT existe THEN 'PASSOU'
         ELSE 'FALHOU: item ficou visivel'
    END
  );

  -- 7. Usuario B nao insere produto ou regra na padaria A.
  SET LOCAL ROLE authenticated;
  PERFORM set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', owner_b::text, 'role', 'authenticated')::text,
    true
  );
  BEGIN
    INSERT INTO public.produtos
      (id, padaria_id, nome, categoria, rendimento, passo, preco, ativo)
    VALUES
      (gen_random_uuid(), padaria_a,
       'TESTE-ISOLAMENTO Produto B contra A',
       'doce', 10, 1, 10, true);
    GET DIAGNOSTICS rc = ROW_COUNT;
    RESET ROLE;
    INSERT INTO pg_temp.isolamento_resultados
    VALUES (
      16, 'Usuario B nao insere produto na padaria A',
      CASE WHEN rc = 0 THEN 'PASSOU'
           ELSE 'FALHOU: insert afetou ' || rc || ' linha(s)'
      END
    );
  EXCEPTION WHEN SQLSTATE '42501' THEN
    RESET ROLE;
    INSERT INTO pg_temp.isolamento_resultados
    VALUES (16, 'Usuario B nao insere produto na padaria A', 'PASSOU');
  WHEN OTHERS THEN
    RESET ROLE;
    INSERT INTO pg_temp.isolamento_resultados
    VALUES (
      16, 'Usuario B nao insere produto na padaria A',
      'FALHOU: ' || SQLSTATE || ' ' || SQLERRM
    );
  END;

  SET LOCAL ROLE authenticated;
  PERFORM set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', owner_b::text, 'role', 'authenticated')::text,
    true
  );
  BEGIN
    INSERT INTO public.regras_consumo
      (id, padaria_id, tipo_evento, categoria,
       fator_adulto_sem_refeicao, fator_adulto_com_refeicao)
    VALUES
      (gen_random_uuid(), padaria_a,
       'TESTE-ISOLAMENTO regra B contra A',
       'doce', 1, 1);
    GET DIAGNOSTICS rc = ROW_COUNT;
    RESET ROLE;
    INSERT INTO pg_temp.isolamento_resultados
    VALUES (
      17, 'Usuario B nao insere regra na padaria A',
      CASE WHEN rc = 0 THEN 'PASSOU'
           ELSE 'FALHOU: insert afetou ' || rc || ' linha(s)'
      END
    );
  EXCEPTION WHEN SQLSTATE '42501' THEN
    RESET ROLE;
    INSERT INTO pg_temp.isolamento_resultados
    VALUES (17, 'Usuario B nao insere regra na padaria A', 'PASSOU');
  WHEN OTHERS THEN
    RESET ROLE;
    INSERT INTO pg_temp.isolamento_resultados
    VALUES (
      17, 'Usuario B nao insere regra na padaria A',
      'FALHOU: ' || SQLSTATE || ' ' || SQLERRM
    );
  END;

  -- 8. Usuario B nao altera nem apaga dados da padaria A.
  SET LOCAL ROLE authenticated;
  PERFORM set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', owner_b::text, 'role', 'authenticated')::text,
    true
  );
  UPDATE public.produtos
  SET preco = 999
  WHERE id = produto_a;
  GET DIAGNOSTICS rc = ROW_COUNT;
  RESET ROLE;
  INSERT INTO pg_temp.isolamento_resultados
  VALUES (
    18, 'Usuario B nao altera produto da padaria A',
    CASE WHEN rc = 0 THEN 'PASSOU'
         ELSE 'FALHOU: update afetou ' || rc || ' linha(s)'
    END
  );

  SET LOCAL ROLE authenticated;
  PERFORM set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', owner_b::text, 'role', 'authenticated')::text,
    true
  );
  DELETE FROM public.produtos WHERE id = produto_a;
  GET DIAGNOSTICS rc = ROW_COUNT;
  RESET ROLE;
  INSERT INTO pg_temp.isolamento_resultados
  VALUES (
    19, 'Usuario B nao apaga produto da padaria A',
    CASE WHEN rc = 0 THEN 'PASSOU'
         ELSE 'FALHOU: delete afetou ' || rc || ' linha(s)'
    END
  );

  SET LOCAL ROLE authenticated;
  PERFORM set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', owner_b::text, 'role', 'authenticated')::text,
    true
  );
  UPDATE public.regras_consumo
  SET fator_adulto_sem_refeicao = 999
  WHERE id = regra_a;
  GET DIAGNOSTICS rc = ROW_COUNT;
  RESET ROLE;
  INSERT INTO pg_temp.isolamento_resultados
  VALUES (
    20, 'Usuario B nao altera regra da padaria A',
    CASE WHEN rc = 0 THEN 'PASSOU'
         ELSE 'FALHOU: update afetou ' || rc || ' linha(s)'
    END
  );

  SET LOCAL ROLE authenticated;
  PERFORM set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', owner_b::text, 'role', 'authenticated')::text,
    true
  );
  UPDATE public.padarias
  SET nome = 'TESTE-ISOLAMENTO Padaria A alterada por B'
  WHERE id = padaria_a;
  GET DIAGNOSTICS rc = ROW_COUNT;
  RESET ROLE;
  INSERT INTO pg_temp.isolamento_resultados
  VALUES (
    21, 'Usuario B nao atualiza padaria A',
    CASE WHEN rc = 0 THEN 'PASSOU'
         ELSE 'FALHOU: update afetou ' || rc || ' linha(s)'
    END
  );

  -- 9. Usuario A insere, edita e desativa produto proprio.
  SET LOCAL ROLE authenticated;
  PERFORM set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', owner_a::text, 'role', 'authenticated')::text,
    true
  );
  BEGIN
    INSERT INTO public.produtos
      (id, padaria_id, nome, categoria, rendimento, passo, preco, ativo)
    VALUES
      (produto_a_novo, padaria_a,
       'TESTE-ISOLAMENTO Produto A proprio',
       'bebida', 10, 1, 15, true);
    GET DIAGNOSTICS rc = ROW_COUNT;

    UPDATE public.produtos
    SET nome = 'TESTE-ISOLAMENTO Produto A editado', preco = 16
    WHERE id = produto_a_novo;
    GET DIAGNOSTICS rc2 = ROW_COUNT;

    UPDATE public.produtos
    SET ativo = false
    WHERE id = produto_a_novo;
    GET DIAGNOSTICS desativacao = ROW_COUNT;
  EXCEPTION WHEN OTHERS THEN
    RESET ROLE;
    INSERT INTO pg_temp.isolamento_resultados
    VALUES (
      22, 'Usuario A insere edita e desativa produto proprio',
      'FALHOU: ' || SQLSTATE || ' ' || SQLERRM
    );
  END;
  RESET ROLE;
  IF NOT EXISTS (
    SELECT 1 FROM pg_temp.isolamento_resultados WHERE ordem = 22
  ) THEN
    INSERT INTO pg_temp.isolamento_resultados
    VALUES (
      22, 'Usuario A insere edita e desativa produto proprio',
      CASE WHEN rc = 1 AND rc2 = 1 AND desativacao = 1 THEN 'PASSOU'
           ELSE 'FALHOU: insert=' || rc || ', update=' || rc2
                || ', desativacao=' || desativacao
      END
    );
  END IF;

  -- 10. Usuario A le o orcamento da propria padaria.
  SET LOCAL ROLE authenticated;
  PERFORM set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', owner_a::text, 'role', 'authenticated')::text,
    true
  );
  SELECT EXISTS (
    SELECT 1 FROM public.orcamentos WHERE id = orcamento_id
  ) INTO existe;
  RESET ROLE;
  INSERT INTO pg_temp.isolamento_resultados
  VALUES (
    23, 'Usuario A le orcamento da propria padaria',
    CASE WHEN existe THEN 'PASSOU'
         ELSE 'FALHOU: orcamento nao ficou visivel'
    END
  );

  -- 11. Usuario B le, insere e edita produto proprio.
  SET LOCAL ROLE authenticated;
  PERFORM set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', owner_b::text, 'role', 'authenticated')::text,
    true
  );
  BEGIN
    SELECT EXISTS (
      SELECT 1 FROM public.produtos WHERE id = produto_b
    ) INTO existe;

    INSERT INTO public.produtos
      (id, padaria_id, nome, categoria, rendimento, passo, preco, ativo)
    VALUES
      (gen_random_uuid(), padaria_b,
       'TESTE-ISOLAMENTO Produto B proprio',
       'doce', 10, 1, 12, true);
    GET DIAGNOSTICS rc = ROW_COUNT;

    UPDATE public.produtos
    SET nome = 'TESTE-ISOLAMENTO Produto B proprio editado', preco = 13
    WHERE padaria_id = padaria_b
      AND nome = 'TESTE-ISOLAMENTO Produto B proprio';
    GET DIAGNOSTICS rc2 = ROW_COUNT;
    RESET ROLE;

    INSERT INTO pg_temp.isolamento_resultados
    VALUES (
      24, 'Usuario B le insere e edita produto proprio',
      CASE WHEN existe AND rc = 1 AND rc2 = 1 THEN 'PASSOU'
           ELSE 'FALHOU: leitura=' || existe
                || ', insert=' || rc || ', update=' || rc2
      END
    );
  EXCEPTION WHEN OTHERS THEN
    RESET ROLE;
    INSERT INTO pg_temp.isolamento_resultados
    VALUES (
      24, 'Usuario B le insere e edita produto proprio',
      'FALHOU: ' || SQLSTATE || ' ' || SQLERRM
    );
  END;

  -- 12. Usuario B nao apaga regras da padaria A.
  SET LOCAL ROLE authenticated;
  PERFORM set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', owner_b::text, 'role', 'authenticated')::text,
    true
  );
  DELETE FROM public.regras_consumo WHERE id = regra_a;
  GET DIAGNOSTICS rc = ROW_COUNT;
  RESET ROLE;
  INSERT INTO pg_temp.isolamento_resultados
  VALUES (
    25, 'Usuario B nao apaga regra da padaria A',
    CASE WHEN rc = 0 THEN 'PASSOU'
         ELSE 'FALHOU: delete afetou ' || rc || ' linha(s)'
    END
  );

  -- 13. O dono A insere e atualiza regras da propria padaria.
  SET LOCAL ROLE authenticated;
  PERFORM set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', owner_a::text, 'role', 'authenticated')::text,
    true
  );
  BEGIN
    INSERT INTO public.regras_consumo
      (id, padaria_id, tipo_evento, rotulo, categoria,
       fator_adulto_sem_refeicao, fator_adulto_com_refeicao)
    VALUES
      (regra_owner_a, padaria_a, 'churrasco_corporativo',
       'Churrasco corporativo', 'bebida', 21, 14);
    GET DIAGNOSTICS rc = ROW_COUNT;

    UPDATE public.regras_consumo
    SET fator_adulto_sem_refeicao = 22,
        fator_adulto_com_refeicao = 15
    WHERE id = regra_owner_a;
    GET DIAGNOSTICS rc2 = ROW_COUNT;
  EXCEPTION WHEN OTHERS THEN
    RESET ROLE;
    INSERT INTO pg_temp.isolamento_resultados
    VALUES (
      26, 'Dono A insere e atualiza regra propria',
      'FALHOU: ' || SQLSTATE || ' ' || SQLERRM
    );
  END;
  RESET ROLE;
  IF NOT EXISTS (
    SELECT 1 FROM pg_temp.isolamento_resultados WHERE ordem = 26
  ) THEN
    INSERT INTO pg_temp.isolamento_resultados
    VALUES (
      26, 'Dono A insere e atualiza regra propria',
      CASE WHEN rc = 1 AND rc2 = 1 THEN 'PASSOU'
           ELSE 'FALHOU: insert=' || rc || ', update=' || rc2
      END
    );
  END IF;

  -- 14. Anonimo consegue ler as regras publicas.
  SET LOCAL ROLE anon;
  PERFORM set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', '', 'role', 'anon')::text,
    true
  );
  SELECT EXISTS (
    SELECT 1 FROM public.regras_consumo WHERE id = regra_a
  ) INTO existe;
  RESET ROLE;
  INSERT INTO pg_temp.isolamento_resultados
  VALUES (
    27, 'Anonimo consegue ler regras',
    CASE WHEN existe THEN 'PASSOU'
         ELSE 'FALHOU: regra nao ficou visivel'
    END
  );

  -- 15. Usuario autenticado qualquer consegue ler regras publicas.
  SET LOCAL ROLE authenticated;
  PERFORM set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', owner_b::text, 'role', 'authenticated')::text,
    true
  );
  SELECT EXISTS (
    SELECT 1 FROM public.regras_consumo WHERE id = regra_a
  ) INTO existe;
  RESET ROLE;
  INSERT INTO pg_temp.isolamento_resultados
  VALUES (
    28, 'Usuario autenticado consegue ler regras',
    CASE WHEN existe THEN 'PASSOU'
         ELSE 'FALHOU: regra nao ficou visivel'
    END
  );

  -- 16. Anonimo nao insere diretamente em orcamentos.
  SET LOCAL ROLE anon;
  PERFORM set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', '', 'role', 'anon')::text,
    true
  );
  BEGIN
    INSERT INTO public.orcamentos (
      id, padaria_id, tipo_evento, adultos, criancas,
      com_refeicao, total, nome_cliente, contato_cliente
    )
    VALUES (
      gen_random_uuid(), padaria_a, 'TESTE-ISOLAMENTO evento A',
      1, 0, false, 1, 'TESTE-ISOLAMENTO', 'TESTE-ISOLAMENTO'
    );
    RESET ROLE;
    INSERT INTO pg_temp.isolamento_resultados
    VALUES (29, 'Anonimo nao insere direto em orcamentos', 'FALHOU');
  EXCEPTION WHEN SQLSTATE '42501' THEN
    RESET ROLE;
    INSERT INTO pg_temp.isolamento_resultados
    VALUES (29, 'Anonimo nao insere direto em orcamentos', 'PASSOU');
  WHEN OTHERS THEN
    RESET ROLE;
    INSERT INTO pg_temp.isolamento_resultados
    VALUES (
      29, 'Anonimo nao insere direto em orcamentos',
      'FALHOU: ' || SQLSTATE || ' ' || SQLERRM
    );
  END;

  -- 17. Anonimo nao insere diretamente em itens_orcamento.
  SET LOCAL ROLE anon;
  PERFORM set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', '', 'role', 'anon')::text,
    true
  );
  BEGIN
    INSERT INTO public.itens_orcamento (
      orcamento_id, produto_id, quantidade, subtotal
    )
    VALUES (orcamento_id, produto_a, 1, 1);
    RESET ROLE;
    INSERT INTO pg_temp.isolamento_resultados
    VALUES (30, 'Anonimo nao insere direto em itens', 'FALHOU');
  EXCEPTION WHEN SQLSTATE '42501' THEN
    RESET ROLE;
    INSERT INTO pg_temp.isolamento_resultados
    VALUES (30, 'Anonimo nao insere direto em itens', 'PASSOU');
  WHEN OTHERS THEN
    RESET ROLE;
    INSERT INTO pg_temp.isolamento_resultados
    VALUES (
      30, 'Anonimo nao insere direto em itens',
      'FALHOU: ' || SQLSTATE || ' ' || SQLERRM
    );
  END;

  -- 18. O servidor calcula o total e ignora preco/subtotal enviados.
  SET LOCAL ROLE authenticated;
  PERFORM set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', owner_a::text, 'role', 'authenticated')::text,
    true
  );
  SELECT o.total
  INTO total_servidor
  FROM public.orcamentos o
  WHERE o.id = orcamento_id;
  RESET ROLE;
  INSERT INTO pg_temp.isolamento_resultados
  VALUES (
    31, 'Total gravado foi calculado pelo servidor',
    CASE WHEN total_servidor = 20 THEN 'PASSOU'
         ELSE 'FALHOU: total=' || coalesce(total_servidor::text, 'nulo')
    END
  );

  -- 19. Produto de outra padaria e produto inativo sao bloqueados.
  SET LOCAL ROLE anon;
  PERFORM set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', '', 'role', 'anon')::text,
    true
  );
  BEGIN
    PERFORM public.criar_orcamento(
      gen_random_uuid(), 'piloto', 'TESTE-ISOLAMENTO evento A',
      1, 0, false, 'TESTE-ISOLAMENTO', 'TESTE-ISOLAMENTO',
      jsonb_build_array(jsonb_build_object(
        'produto_id', produto_b, 'quantidade', 1
      ))
    );
    RESET ROLE;
    INSERT INTO pg_temp.isolamento_resultados
    VALUES (32, 'Produto de outra padaria foi bloqueado', 'FALHOU');
  EXCEPTION WHEN OTHERS THEN
    RESET ROLE;
    INSERT INTO pg_temp.isolamento_resultados
    VALUES (
      32, 'Produto de outra padaria foi bloqueado',
      CASE WHEN SQLSTATE = 'P1008' THEN 'PASSOU'
           ELSE 'FALHOU: ' || SQLSTATE || ' ' || SQLERRM
      END
    );
  END;

  SET LOCAL ROLE authenticated;
  PERFORM set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', owner_a::text, 'role', 'authenticated')::text,
    true
  );
  UPDATE public.produtos
  SET ativo = false
  WHERE id = produto_a;
  RESET ROLE;

  SET LOCAL ROLE anon;
  PERFORM set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', '', 'role', 'anon')::text,
    true
  );
  BEGIN
    PERFORM public.criar_orcamento(
      gen_random_uuid(), 'piloto', 'TESTE-ISOLAMENTO evento A',
      1, 0, false, 'TESTE-ISOLAMENTO', 'TESTE-ISOLAMENTO',
      jsonb_build_array(jsonb_build_object(
        'produto_id', produto_a, 'quantidade', 1
      ))
    );
    RESET ROLE;
    INSERT INTO pg_temp.isolamento_resultados
    VALUES (33, 'Produto inativo foi bloqueado', 'FALHOU');
  EXCEPTION WHEN OTHERS THEN
    RESET ROLE;
    INSERT INTO pg_temp.isolamento_resultados
    VALUES (
      33, 'Produto inativo foi bloqueado',
      CASE WHEN SQLSTATE = 'P1008' THEN 'PASSOU'
           ELSE 'FALHOU: ' || SQLSTATE || ' ' || SQLERRM
      END
    );
  END;

  SET LOCAL ROLE authenticated;
  PERFORM set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', owner_a::text, 'role', 'authenticated')::text,
    true
  );
  UPDATE public.produtos
  SET ativo = true
  WHERE id = produto_a;
  RESET ROLE;

  -- 20. Quantidade zero e quantidade 10000 sao bloqueadas.
  SET LOCAL ROLE anon;
  PERFORM set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', '', 'role', 'anon')::text,
    true
  );
  BEGIN
    PERFORM public.criar_orcamento(
      gen_random_uuid(), 'piloto', 'TESTE-ISOLAMENTO evento A',
      1, 0, false, 'TESTE-ISOLAMENTO', 'TESTE-ISOLAMENTO',
      jsonb_build_array(jsonb_build_object(
        'produto_id', produto_a, 'quantidade', 0
      ))
    );
    RESET ROLE;
    INSERT INTO pg_temp.isolamento_resultados
    VALUES (34, 'Quantidade zero foi bloqueada', 'FALHOU');
  EXCEPTION WHEN OTHERS THEN
    RESET ROLE;
    INSERT INTO pg_temp.isolamento_resultados
    VALUES (
      34, 'Quantidade zero foi bloqueada',
      CASE WHEN SQLSTATE = 'P1007' THEN 'PASSOU'
           ELSE 'FALHOU: ' || SQLSTATE || ' ' || SQLERRM
      END
    );
  END;

  SET LOCAL ROLE anon;
  PERFORM set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', '', 'role', 'anon')::text,
    true
  );
  BEGIN
    PERFORM public.criar_orcamento(
      gen_random_uuid(), 'piloto', 'TESTE-ISOLAMENTO evento A',
      1, 0, false, 'TESTE-ISOLAMENTO', 'TESTE-ISOLAMENTO',
      jsonb_build_array(jsonb_build_object(
        'produto_id', produto_a, 'quantidade', 10000
      ))
    );
    RESET ROLE;
    INSERT INTO pg_temp.isolamento_resultados
    VALUES (35, 'Quantidade 10000 foi bloqueada', 'FALHOU');
  EXCEPTION WHEN OTHERS THEN
    RESET ROLE;
    INSERT INTO pg_temp.isolamento_resultados
    VALUES (
      35, 'Quantidade 10000 foi bloqueada',
      CASE WHEN SQLSTATE = 'P1007' THEN 'PASSOU'
           ELSE 'FALHOU: ' || SQLSTATE || ' ' || SQLERRM
      END
    );
  END;

  -- 21. Lista vazia e lista com 51 itens sao bloqueadas.
  SET LOCAL ROLE anon;
  PERFORM set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', '', 'role', 'anon')::text,
    true
  );
  BEGIN
    PERFORM public.criar_orcamento(
      gen_random_uuid(), 'piloto', 'TESTE-ISOLAMENTO evento A',
      1, 0, false, 'TESTE-ISOLAMENTO', 'TESTE-ISOLAMENTO',
      '[]'::jsonb
    );
    RESET ROLE;
    INSERT INTO pg_temp.isolamento_resultados
    VALUES (36, 'Lista vazia foi bloqueada', 'FALHOU');
  EXCEPTION WHEN OTHERS THEN
    RESET ROLE;
    INSERT INTO pg_temp.isolamento_resultados
    VALUES (
      36, 'Lista vazia foi bloqueada',
      CASE WHEN SQLSTATE = 'P1006' THEN 'PASSOU'
           ELSE 'FALHOU: ' || SQLSTATE || ' ' || SQLERRM
      END
    );
  END;

  SET LOCAL ROLE anon;
  PERFORM set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', '', 'role', 'anon')::text,
    true
  );
  BEGIN
    PERFORM public.criar_orcamento(
      gen_random_uuid(), 'piloto', 'TESTE-ISOLAMENTO evento A',
      1, 0, false, 'TESTE-ISOLAMENTO', 'TESTE-ISOLAMENTO',
      (
        SELECT pg_catalog.jsonb_agg(
          pg_catalog.jsonb_build_object(
            'produto_id', produto_a,
            'quantidade', 1
          )
        )
        FROM pg_catalog.generate_series(1, 51)
      )
    );
    RESET ROLE;
    INSERT INTO pg_temp.isolamento_resultados
    VALUES (37, 'Lista com 51 itens foi bloqueada', 'FALHOU');
  EXCEPTION WHEN OTHERS THEN
    RESET ROLE;
    INSERT INTO pg_temp.isolamento_resultados
    VALUES (
      37, 'Lista com 51 itens foi bloqueada',
      CASE WHEN SQLSTATE = 'P1006' THEN 'PASSOU'
           ELSE 'FALHOU: ' || SQLSTATE || ' ' || SQLERRM
      END
    );
  END;

  -- 22. Nome vazio e slug inexistente sao bloqueados.
  SET LOCAL ROLE anon;
  PERFORM set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', '', 'role', 'anon')::text,
    true
  );
  BEGIN
    PERFORM public.criar_orcamento(
      gen_random_uuid(), 'piloto', 'TESTE-ISOLAMENTO evento A',
      1, 0, false, '   ', 'TESTE-ISOLAMENTO',
      jsonb_build_array(jsonb_build_object(
        'produto_id', produto_a, 'quantidade', 1
      ))
    );
    RESET ROLE;
    INSERT INTO pg_temp.isolamento_resultados
    VALUES (38, 'Nome vazio foi bloqueado', 'FALHOU');
  EXCEPTION WHEN OTHERS THEN
    RESET ROLE;
    INSERT INTO pg_temp.isolamento_resultados
    VALUES (
      38, 'Nome vazio foi bloqueado',
      CASE WHEN SQLSTATE = 'P1004' THEN 'PASSOU'
           ELSE 'FALHOU: ' || SQLSTATE || ' ' || SQLERRM
      END
    );
  END;

  SET LOCAL ROLE anon;
  PERFORM set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', '', 'role', 'anon')::text,
    true
  );
  BEGIN
    PERFORM public.criar_orcamento(
      gen_random_uuid(), 'slug-inexistente', 'TESTE-ISOLAMENTO evento A',
      1, 0, false, 'TESTE-ISOLAMENTO', 'TESTE-ISOLAMENTO',
      jsonb_build_array(jsonb_build_object(
        'produto_id', produto_a, 'quantidade', 1
      ))
    );
    RESET ROLE;
    INSERT INTO pg_temp.isolamento_resultados
    VALUES (39, 'Slug inexistente foi bloqueado', 'FALHOU');
  EXCEPTION WHEN OTHERS THEN
    RESET ROLE;
    INSERT INTO pg_temp.isolamento_resultados
    VALUES (
      39, 'Slug inexistente foi bloqueado',
      CASE WHEN SQLSTATE = 'P1001' THEN 'PASSOU'
           ELSE 'FALHOU: ' || SQLSTATE || ' ' || SQLERRM
      END
    );
  END;

  -- 40. Dono A atualiza nome e whatsapp da propria padaria.
  SET LOCAL ROLE authenticated;
  PERFORM set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', owner_a::text, 'role', 'authenticated')::text,
    true
  );
  BEGIN
    UPDATE public.padarias
    SET nome = 'TESTE-ISOLAMENTO Padaria A atualizada',
        whatsapp = '5551999999999'
    WHERE id = padaria_a;
    GET DIAGNOSTICS rc = ROW_COUNT;
    RESET ROLE;
    INSERT INTO pg_temp.isolamento_resultados
    VALUES (
      40, 'Dono A atualiza nome e whatsapp da propria padaria',
      CASE WHEN rc = 1 THEN 'PASSOU'
           ELSE 'FALHOU: update afetou ' || rc || ' linha(s)'
      END
    );
  EXCEPTION WHEN OTHERS THEN
    RESET ROLE;
    INSERT INTO pg_temp.isolamento_resultados
    VALUES (
      40, 'Dono A atualiza nome e whatsapp da propria padaria',
      'FALHOU: ' || SQLSTATE || ' ' || SQLERRM
    );
  END;

  -- 41. Dono A nao consegue alterar slug.
  SET LOCAL ROLE authenticated;
  PERFORM set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', owner_a::text, 'role', 'authenticated')::text,
    true
  );
  BEGIN
    UPDATE public.padarias
    SET slug = 'slug-alterado-pelo-teste'
    WHERE id = padaria_a;
    GET DIAGNOSTICS rc = ROW_COUNT;
  EXCEPTION WHEN SQLSTATE '42501' THEN
    rc := 0;
  WHEN OTHERS THEN
    rc := -1;
  END;
  RESET ROLE;
  INSERT INTO pg_temp.isolamento_resultados
  VALUES (
    41, 'Dono A nao altera slug da propria padaria',
    CASE WHEN rc = 0 THEN 'PASSOU'
         ELSE 'FALHOU: update afetou ' || rc || ' linha(s)'
    END
  );

  -- 42. Dono A nao consegue alterar owner_id.
  SET LOCAL ROLE authenticated;
  PERFORM set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', owner_a::text, 'role', 'authenticated')::text,
    true
  );
  BEGIN
    UPDATE public.padarias
    SET owner_id = owner_b
    WHERE id = padaria_a;
    GET DIAGNOSTICS rc = ROW_COUNT;
  EXCEPTION WHEN SQLSTATE '42501' THEN
    rc := 0;
  WHEN OTHERS THEN
    rc := -1;
  END;
  RESET ROLE;
  INSERT INTO pg_temp.isolamento_resultados
  VALUES (
    42, 'Dono A nao altera owner_id da propria padaria',
    CASE WHEN rc = 0 THEN 'PASSOU'
         ELSE 'FALHOU: update afetou ' || rc || ' linha(s)'
    END
  );

  -- 43. Usuario B nao altera padaria A.
  SET LOCAL ROLE authenticated;
  PERFORM set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', owner_b::text, 'role', 'authenticated')::text,
    true
  );
  BEGIN
    UPDATE public.padarias
    SET nome = 'TESTE-ISOLAMENTO Alterada por B',
        whatsapp = '5551988887777'
    WHERE id = padaria_a;
    GET DIAGNOSTICS rc = ROW_COUNT;
  EXCEPTION WHEN OTHERS THEN
    rc := -1;
  END;
  RESET ROLE;
  INSERT INTO pg_temp.isolamento_resultados
  VALUES (
    43, 'Usuario B nao altera padaria A',
    CASE WHEN rc = 0 THEN 'PASSOU'
         ELSE 'FALHOU: update afetou ' || rc || ' linha(s)'
    END
  );

  -- 44. Anonimo nao altera padarias.
  SET LOCAL ROLE anon;
  PERFORM set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', '', 'role', 'anon')::text,
    true
  );
  BEGIN
    UPDATE public.padarias
    SET nome = 'TESTE-ISOLAMENTO Alterada por anonimo',
        whatsapp = '5551977776666'
    WHERE id = padaria_a;
    GET DIAGNOSTICS rc = ROW_COUNT;
  EXCEPTION WHEN SQLSTATE '42501' THEN
    rc := 0;
  WHEN OTHERS THEN
    rc := -1;
  END;
  RESET ROLE;
  INSERT INTO pg_temp.isolamento_resultados
  VALUES (
    44, 'Anonimo nao altera padarias',
    CASE WHEN rc = 0 THEN 'PASSOU'
         ELSE 'FALHOU: update afetou ' || rc || ' linha(s)'
    END
  );

  -- 45. Restricao CHECK rejeita whatsapp com formato invalido.
  SET LOCAL ROLE authenticated;
  PERFORM set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', owner_a::text, 'role', 'authenticated')::text,
    true
  );
  BEGIN
    UPDATE public.padarias
    SET whatsapp = '11999999999'
    WHERE id = padaria_a;
    RESET ROLE;
    INSERT INTO pg_temp.isolamento_resultados
    VALUES (45, 'Whatsapp com formato invalido foi rejeitado', 'FALHOU');
  EXCEPTION WHEN SQLSTATE '23514' THEN
    RESET ROLE;
    INSERT INTO pg_temp.isolamento_resultados
    VALUES (45, 'Whatsapp com formato invalido foi rejeitado', 'PASSOU');
  WHEN SQLSTATE '42501' THEN
    RESET ROLE;
    INSERT INTO pg_temp.isolamento_resultados
    VALUES (45, 'Whatsapp com formato invalido foi rejeitado',
      'FALHOU: sem permissao para alterar whatsapp');
  WHEN OTHERS THEN
    RESET ROLE;
    INSERT INTO pg_temp.isolamento_resultados
    VALUES (
      45, 'Whatsapp com formato invalido foi rejeitado',
      'FALHOU: ' || SQLSTATE || ' ' || SQLERRM
    );
  END;

  RESET ROLE;
END;
$$;

RESET ROLE;

SELECT
  ordem,
  teste,
  resultado
FROM pg_temp.isolamento_resultados
ORDER BY ordem;

SELECT
  concat(
    count(*) FILTER (WHERE resultado LIKE 'PASSOU%'),
    ' de ',
    count(*),
    ' passaram'
  ) AS resumo
FROM pg_temp.isolamento_resultados;

ROLLBACK;

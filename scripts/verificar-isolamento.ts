import 'dotenv/config'
import { createClient } from '@supabase/supabase-js'

type Resultado = 'PASSOU' | 'FALHOU'

const url =
  process.env.VITE_SUPABASE_URL ??
  process.env.NEXT_PUBLIC_SUPABASE_URL
const anonKey =
  process.env.VITE_SUPABASE_ANON_KEY ??
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY ??
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY

const required = [
  ['VITE_SUPABASE_URL', url],
  ['VITE_SUPABASE_ANON_KEY', anonKey],
  ['TEST_USER_A_EMAIL', process.env.TEST_USER_A_EMAIL],
  ['TEST_USER_A_PASSWORD', process.env.TEST_USER_A_PASSWORD],
  ['TEST_USER_B_EMAIL', process.env.TEST_USER_B_EMAIL],
  ['TEST_USER_B_PASSWORD', process.env.TEST_USER_B_PASSWORD],
] as const

const missing = required
  .filter(([, value]) => !value)
  .map(([name]) => name)

if (missing.length > 0) {
  console.error(`Variáveis ausentes: ${missing.join(', ')}`)
  console.error('NÃO EXECUTADO: faltam variáveis')
  process.exit(1)
}

const supabaseA = createClient(url!, anonKey!)
const supabaseB = createClient(url!, anonKey!)

function imprimir(nome: string, resultado: Resultado, detalhe?: string) {
  console.log(`${resultado} - ${nome}${detalhe ? `: ${detalhe}` : ''}`)
}

async function signIn(
  supabase: ReturnType<typeof createClient>,
  email: string,
  password: string,
) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  })
  if (error) throw error
  return data.user
}

async function main() {
  await signIn(
    supabaseA,
    process.env.TEST_USER_A_EMAIL!,
    process.env.TEST_USER_A_PASSWORD!,
  )

  const { data: padariaA, error: erroPadariaA } = await supabaseA
    .from('padarias')
    .select('id, nome, slug')
    .eq('owner_id', (await supabaseA.auth.getUser()).data.user?.id ?? '')
    .maybeSingle()

  if (erroPadariaA || !padariaA) {
    console.error('FALHOU - Preparação da padaria A')
    process.exit(1)
  }

  const { data: produtoA } = await supabaseA
    .from('produtos')
    .select('id')
    .eq('padaria_id', padariaA.id)
    .limit(1)
    .maybeSingle()

  const { data: regraA } = await supabaseA
    .from('regras_consumo')
    .select('id')
    .eq('padaria_id', padariaA.id)
    .limit(1)
    .maybeSingle()

  const nomeOrcamentoTeste = 'TESTE-ISOLAMENTO'
  const { data: orcamentoA, error: erroCriacao } = await supabaseA
    .from('orcamentos')
    .insert({
      padaria_id: padariaA.id,
      tipo_evento: 'teste',
      adultos: 1,
      criancas: 0,
      com_refeicao: false,
      total: 0,
      nome_cliente: nomeOrcamentoTeste,
      contato_cliente: 'script-verificacao',
    })
    .select('id')
    .maybeSingle()

  if (erroCriacao || !orcamentoA) {
    console.error('FALHOU - Preparação do orçamento da padaria A')
    process.exit(1)
  }

  await supabaseA.auth.signOut()

  await signIn(
    supabaseB,
    process.env.TEST_USER_B_EMAIL!,
    process.env.TEST_USER_B_PASSWORD!,
  )

  const { data: orcamentosVazados, error: erroLeitura } = await supabaseB
    .from('orcamentos')
    .select('id')
    .eq('padaria_id', padariaA.id)

  imprimir(
    'Usuário B não lista orçamentos da padaria A',
    !erroLeitura && orcamentosVazados?.length === 0 ? 'PASSOU' : 'FALHOU',
  )

  let passou = false
  if (produtoA) {
    const { data: produtoAlterado } = await supabaseB
      .from('produtos')
      .update({ nome: 'ALTERADO-POR-USUARIO-B' })
      .eq('id', produtoA.id)
      .select('id')

    passou = !produtoAlterado || produtoAlterado.length === 0
  } else {
    passou = true
  }
  imprimir('Usuário B não altera produtos da padaria A', passou ? 'PASSOU' : 'FALHOU')

  if (produtoA) {
    const { data: produtoApagado } = await supabaseB
      .from('produtos')
      .delete()
      .eq('id', produtoA.id)
      .select('id')

    passou = !produtoApagado || produtoApagado.length === 0
  } else {
    passou = true
  }
  imprimir('Usuário B não apaga produtos da padaria A', passou ? 'PASSOU' : 'FALHOU')

  if (regraA) {
    const { data: regraAlterada } = await supabaseB
      .from('regras_consumo')
      .update({ fator_adulto_sem_refeicao: 999 })
      .eq('id', regraA.id)
      .select('id')

    passou = !regraAlterada || regraAlterada.length === 0
  } else {
    passou = true
  }
  imprimir('Usuário B não altera regras da padaria A', passou ? 'PASSOU' : 'FALHOU')

  const { data: padariaAlterada } = await supabaseB
    .from('padarias')
    .update({ nome: 'ALTERADA-POR-USUARIO-B' })
    .eq('id', padariaA.id)
    .select('id')

  imprimir(
    'Usuário B não atualiza a padaria A',
    !padariaAlterada || padariaAlterada.length === 0 ? 'PASSOU' : 'FALHOU',
  )

  await supabaseB.auth.signOut()

  const supabaseAnonimo = createClient(url!, anonKey!)
  const orcamentoAnonimoId = crypto.randomUUID()
  const itemAnonimoId = crypto.randomUUID()

  const { data: padariaB, error: erroPadariaB } = await supabaseAnonimo
    .from('padarias')
    .select('id')
    .eq('slug', 'teste-isolamento')
    .maybeSingle()

  const { data: produtoB, error: erroProdutoB } = padariaB
    ? await supabaseAnonimo
        .from('produtos')
        .select('id')
        .eq('padaria_id', padariaB.id)
        .limit(1)
        .maybeSingle()
    : { data: null, error: null }

  const { error: erroOrcamentoAnonimo } = await supabaseAnonimo
    .from('orcamentos')
    .insert({
      id: orcamentoAnonimoId,
      padaria_id: padariaA.id,
      tipo_evento: 'teste-anonimo',
      adultos: 1,
      criancas: 0,
      com_refeicao: false,
      total: 0,
      nome_cliente: 'TESTE-ISOLAMENTO',
      contato_cliente: 'script-verificacao',
    })

  let itemValidoInserido = false
  if (!erroOrcamentoAnonimo) {
    const { error: erroItemAnonimo } = await supabaseAnonimo
      .from('itens_orcamento')
      .insert({
        id: itemAnonimoId,
        orcamento_id: orcamentoAnonimoId,
        produto_id: produtoA?.id,
        quantidade: 1,
        subtotal: 0,
      })
    itemValidoInserido = !erroItemAnonimo
  }

  imprimir(
    'Usuário anônimo insere orçamento e item válidos',
    !erroOrcamentoAnonimo && itemValidoInserido ? 'PASSOU' : 'FALHOU',
  )

  let itemMisturadoInserido = false
  if (padariaB && produtoB && !erroPadariaB && !erroProdutoB) {
    const orcamentoMisturadoId = crypto.randomUUID()
    const { error: erroOrcamentoMisturado } = await supabaseAnonimo
      .from('orcamentos')
      .insert({
        id: orcamentoMisturadoId,
        padaria_id: padariaA.id,
        tipo_evento: 'teste-mistura',
        adultos: 1,
        criancas: 0,
        com_refeicao: false,
        total: 0,
        nome_cliente: 'TESTE-ISOLAMENTO',
        contato_cliente: 'script-verificacao',
      })

    if (!erroOrcamentoMisturado) {
      const { error: erroItemMisturado } = await supabaseAnonimo
        .from('itens_orcamento')
        .insert({
          id: crypto.randomUUID(),
          orcamento_id: orcamentoMisturadoId,
          produto_id: produtoB.id,
          quantidade: 1,
          subtotal: 0,
        })
      itemMisturadoInserido = !erroItemMisturado
    }
  }

  imprimir(
    'Usuário anônimo não mistura orçamento da padaria A com produto da padaria B',
    padariaB && produtoB && !itemMisturadoInserido ? 'PASSOU' : 'FALHOU',
  )
}

const sqlLimpeza = `delete from public.itens_orcamento
where orcamento_id in (
  select id
  from public.orcamentos
  where nome_cliente = 'TESTE-ISOLAMENTO'
);

delete from public.orcamentos
where nome_cliente = 'TESTE-ISOLAMENTO';`

function imprimirInstrucaoLimpeza() {
  console.log('Limpeza no SQL Editor (itens primeiro, depois orçamentos):')
  console.log(sqlLimpeza)
}

main()
  .catch(() => console.error('FALHOU - Erro de execução da verificação'))
  .finally(async () => {
    await supabaseA.auth.signOut()
    await supabaseB.auth.signOut()
    imprimirInstrucaoLimpeza()
  })

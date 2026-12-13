import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from './database.types'
import type { DadosFormularioProduto } from './produtos'

type Supabase = SupabaseClient<Database>

export async function salvarProduto(
  supabase: Supabase,
  padariaId: string,
  dados: DadosFormularioProduto,
  produtoId?: string,
) {
  if (produtoId) {
    return supabase
      .from('produtos')
      .update(dados)
      .eq('id', produtoId)
      .eq('padaria_id', padariaId)
      .select('id')
      .single()
  }

  return supabase
    .from('produtos')
    .insert({ ...dados, padaria_id: padariaId })
    .select('id')
    .single()
}

export async function excluirProduto(
  supabase: Supabase,
  padariaId: string,
  produtoId: string,
) {
  return supabase
    .from('produtos')
    .delete()
    .eq('id', produtoId)
    .eq('padaria_id', padariaId)
}

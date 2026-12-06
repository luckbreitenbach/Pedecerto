import { getSupabaseClient } from './supabase'
import type { Categoria, Database } from './database.types'

export type Padaria = Pick<
  Database['public']['Tables']['padarias']['Row'],
  'id' | 'nome' | 'slug' | 'whatsapp'
>

export type Produto = Database['public']['Tables']['produtos']['Row']
export type RegraConsumo = Database['public']['Tables']['regras_consumo']['Row']

export type PadariaCatalogo = {
  padaria: Padaria
  produtos: Produto[]
  regras: RegraConsumo[]
}

export async function listarPadarias(): Promise<Padaria[]> {
  const { data, error } = await getSupabaseClient()
    .from('padarias')
    .select('id, nome, slug, whatsapp')
    .order('nome')

  if (error) {
    throw new Error(`Não foi possível carregar as padarias: ${error.message}`)
  }

  return data
}

export async function buscarCatalogoPadaria(
  slug: string,
): Promise<PadariaCatalogo | null> {
  const supabase = getSupabaseClient()
  const { data: padaria, error: erroPadaria } = await supabase
    .from('padarias')
    .select('id, nome, slug, whatsapp')
    .eq('slug', slug)
    .maybeSingle()

  if (erroPadaria) {
    throw new Error(`Não foi possível carregar a padaria: ${erroPadaria.message}`)
  }

  if (!padaria) {
    return null
  }

  const [resultadoProdutos, resultadoRegras] = await Promise.all([
    supabase
      .from('produtos')
      .select('*')
      .eq('padaria_id', padaria.id)
      .eq('ativo', true)
      .order('categoria')
      .order('nome'),
    supabase
      .from('regras_consumo')
      .select('*')
      .eq('padaria_id', padaria.id)
      .order('tipo_evento')
      .order('categoria'),
  ])

  if (resultadoProdutos.error) {
    throw new Error(
      `Não foi possível carregar os produtos: ${resultadoProdutos.error.message}`,
    )
  }

  if (resultadoRegras.error) {
    throw new Error(
      `Não foi possível carregar as regras de consumo: ${resultadoRegras.error.message}`,
    )
  }

  return {
    padaria,
    produtos: resultadoProdutos.data,
    regras: resultadoRegras.data,
  }
}

export const categorias: Record<Categoria, string> = {
  salgado: 'Salgados',
  doce: 'Doces',
  bolo: 'Bolos',
  bebida: 'Bebidas',
}

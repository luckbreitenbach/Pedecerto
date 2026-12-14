import { getSupabaseClient } from './supabase'
import type { Categoria, Database } from './database.types'
import { rotulosCategoria } from './rotulos'

export type Padaria = Pick<
  Database['public']['Tables']['padarias']['Row'],
  'id' | 'nome' | 'slug' | 'whatsapp'
>

export type Produto = Database['public']['Tables']['produtos']['Row']
export type ProdutoPublico = Pick<
  Produto,
  'id' | 'nome' | 'categoria' | 'rendimento' | 'passo' | 'preco' | 'ativo'
>
export type RegraConsumo = Database['public']['Tables']['regras_consumo']['Row']

export type PadariaCatalogo = {
  padaria: Padaria
  produtos: ProdutoPublico[]
  regras: RegraConsumo[]
}

const padariaFicticia: Padaria = {
  id: '00000000-0000-4000-8000-000000000001',
  nome: 'Padaria Fictícia Demo',
  slug: 'ficticia',
  whatsapp: null,
}

export function criarCatalogoFicticio(): PadariaCatalogo {
  const padariaId = padariaFicticia.id
  const produtos: Produto[] = [
    {
      id: 'demo-salgado-coxinha',
      padaria_id: padariaId,
      nome: 'Coxinha de frango',
      categoria: 'salgado',
      rendimento: 100,
      passo: 0.5,
      preco: 90,
      ativo: true,
    },
    {
      id: 'demo-salgado-risole',
      padaria_id: padariaId,
      nome: 'Risole de carne',
      categoria: 'salgado',
      rendimento: 100,
      passo: 0.5,
      preco: 95,
      ativo: true,
    },
    {
      id: 'demo-doce-brigadeiro',
      padaria_id: padariaId,
      nome: 'Brigadeiro',
      categoria: 'doce',
      rendimento: 100,
      passo: 0.5,
      preco: 110,
      ativo: true,
    },
    {
      id: 'demo-bolo-chocolate',
      padaria_id: padariaId,
      nome: 'Bolo de chocolate',
      categoria: 'bolo',
      rendimento: 10,
      passo: 1,
      preco: 130,
      ativo: true,
    },
    {
      id: 'demo-bebida-refrigerante',
      padaria_id: padariaId,
      nome: 'Refrigerante 2L',
      categoria: 'bebida',
      rendimento: 4,
      passo: 1,
      preco: 12,
      ativo: true,
    },
  ]

  const regras: RegraConsumo[] = [
    ['salgado', 12, 5],
    ['doce', 6, 4],
    ['bolo', 1, 1],
    ['bebida', 2, 2],
  ].map(([categoria, semRefeicao, comRefeicao]) => ({
    id: `demo-regra-${categoria}`,
    padaria_id: padariaId,
    tipo_evento: 'aniversario',
    categoria: categoria as Categoria,
    rotulo: null,
    fator_adulto_sem_refeicao: semRefeicao as number,
    fator_adulto_com_refeicao: comRefeicao as number,
  }))

  return { padaria: padariaFicticia, produtos, regras }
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
  if (slug === 'ficticia') {
    return criarCatalogoFicticio()
  }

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
      .select('id, nome, categoria, rendimento, passo, preco, ativo')
      .eq('padaria_id', padaria.id)
      .eq('ativo', true)
      .order('categoria')
      .order('nome'),
    supabase
      .from('regras_consumo')
      .select('id, padaria_id, tipo_evento, rotulo, categoria, fator_adulto_sem_refeicao, fator_adulto_com_refeicao')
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

export const categorias: Record<Categoria, string> = rotulosCategoria

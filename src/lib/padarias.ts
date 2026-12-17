import { buscarPublico } from './restPublico'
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
  try {
    return await buscarPublico<Padaria[]>('padarias', {
      select: 'id,nome,slug,whatsapp',
      order: 'nome.asc',
    })
  } catch (erro) {
    throw new Error(
      `Não foi possível carregar as padarias: ${erro instanceof Error ? erro.message : String(erro)}`,
    )
  }
}

type ProdutoComPadaria = ProdutoPublico & { padarias?: unknown }
type RegraComPadaria = RegraConsumo & { padarias?: unknown }

function semPadariaEmbutida<T extends { padarias?: unknown }>(linhas: T[]): T[] {
  return linhas.map(({ padarias: _padarias, ...resto }) => resto as T)
}

const catalogosPrefetch = new Map<string, Promise<PadariaCatalogo | null>>()

/**
 * Começa a buscar o catálogo antes de a página do cliente montar
 * (chamado na entrada do app, em paralelo com o download/parse dos
 * chunks). A primeira chamada de `buscarCatalogoPadaria` com o mesmo
 * slug reaproveita a promessa; tentativas seguintes buscam de novo.
 */
export function prefetchCatalogoPadaria(slug: string): void {
  if (slug === 'ficticia' || catalogosPrefetch.has(slug)) return
  const promessa = buscarCatalogoPadaria(slug)
  // Evita rejeição não tratada se a página nunca consumir o prefetch;
  // quem consumir continua vendo o erro pela promessa original.
  promessa.catch(() => undefined)
  catalogosPrefetch.set(slug, promessa)
}

export async function buscarCatalogoPadaria(
  slug: string,
): Promise<PadariaCatalogo | null> {
  if (slug === 'ficticia') {
    return criarCatalogoFicticio()
  }

  const prefetch = catalogosPrefetch.get(slug)
  if (prefetch) {
    catalogosPrefetch.delete(slug)
    return prefetch
  }

  // As três leituras públicas vão em paralelo: produtos e regras são
  // filtrados pelo slug da padaria (join `padarias!inner`), sem esperar
  // a consulta da padaria terminar para descobrir o id. Mesmas tabelas,
  // colunas e RLS de antes; só muda o transporte (fetch, sem supabase-js)
  // e o fato de não haver cascata de duas rodadas de rede.
  const [resultadoPadaria, resultadoProdutos, resultadoRegras] =
    await Promise.allSettled([
      buscarPublico<Padaria[]>('padarias', {
        select: 'id,nome,slug,whatsapp',
        slug: `eq.${slug}`,
        limit: '1',
      }),
      buscarPublico<ProdutoComPadaria[]>('produtos', {
        select: 'id,nome,categoria,rendimento,passo,preco,ativo,padarias!inner(slug)',
        'padarias.slug': `eq.${slug}`,
        ativo: 'eq.true',
        order: 'categoria.asc,nome.asc',
      }),
      buscarPublico<RegraComPadaria[]>('regras_consumo', {
        select: 'id,padaria_id,tipo_evento,rotulo,categoria,fator_adulto_sem_refeicao,fator_adulto_com_refeicao,padarias!inner(slug)',
        'padarias.slug': `eq.${slug}`,
        order: 'tipo_evento.asc,categoria.asc',
      }),
    ])

  if (resultadoPadaria.status === 'rejected') {
    const erro: unknown = resultadoPadaria.reason
    throw new Error(
      `Não foi possível carregar a padaria: ${erro instanceof Error ? erro.message : String(erro)}`,
    )
  }

  const padaria = resultadoPadaria.value[0]
  if (!padaria) {
    return null
  }

  if (resultadoProdutos.status === 'rejected') {
    const erro: unknown = resultadoProdutos.reason
    throw new Error(
      `Não foi possível carregar os produtos: ${erro instanceof Error ? erro.message : String(erro)}`,
    )
  }

  if (resultadoRegras.status === 'rejected') {
    const erro: unknown = resultadoRegras.reason
    throw new Error(
      `Não foi possível carregar as regras de consumo: ${erro instanceof Error ? erro.message : String(erro)}`,
    )
  }

  return {
    padaria,
    produtos: semPadariaEmbutida(resultadoProdutos.value),
    regras: semPadariaEmbutida(resultadoRegras.value),
  }
}

export const categorias: Record<Categoria, string> = rotulosCategoria

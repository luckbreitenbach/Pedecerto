import type { Categoria } from './database.types'
import type { ProdutoCalculo, RegraConsumo } from './calculo'

export type SelecaoCatalogo = {
  categoriasAtivas: Record<Categoria, boolean>
  produtoIds: string[]
}

export function filtrarCatalogoSelecionado(
  produtos: ProdutoCalculo[],
  regras: RegraConsumo[],
  selecao: SelecaoCatalogo,
): { produtos: ProdutoCalculo[]; regras: RegraConsumo[] } {
  const categoriasAtivas = new Set(
    Object.entries(selecao.categoriasAtivas)
      .filter(([, ativa]) => ativa)
      .map(([categoria]) => categoria),
  )
  const produtoIds = new Set(selecao.produtoIds)
  const produtosSelecionados = produtos.filter(
    (produto) =>
      produto.ativo &&
      categoriasAtivas.has(produto.categoria) &&
      produtoIds.has(produto.id),
  )
  const categoriasComProdutosSelecionados = new Set(
    produtosSelecionados.map((produto) => produto.categoria),
  )

  return {
    produtos: produtosSelecionados,
    regras: regras.filter((regra) =>
      categoriasComProdutosSelecionados.has(regra.categoria),
    ),
  }
}

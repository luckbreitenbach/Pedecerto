import type { ResultadoCalculo } from './calculo'

export function temCatalogoConfigurado(
  produtos: readonly unknown[],
  regras: readonly unknown[],
): boolean {
  const temProdutosAtivos = produtos.some((produto) => {
    if (!produto || typeof produto !== 'object') return false
    return 'ativo' in produto && produto.ativo === true
  })

  return temProdutosAtivos && regras.length > 0
}

export function resultadoValido(
  resultado: ResultadoCalculo | null,
): resultado is ResultadoCalculo {
  if (!resultado) return false
  if (!Number.isFinite(resultado.total)) return false

  return resultado.itens.every(
    (item) =>
      Number.isFinite(item.quantidade) &&
      item.quantidade >= 0 &&
      Number.isFinite(item.subtotal),
  )
}

export function resultadoVazio(resultado: ResultadoCalculo): boolean {
  return (
    resultado.itens.length === 0 ||
    resultado.itens.every((item) => item.quantidade <= 0)
  )
}

export function categoriasSemRegraParaEvento(
  produtos: readonly { categoria: string }[],
  regras: readonly { categoria: string; tipo_evento: string }[],
  tipoEvento: string,
): string[] {
  const categoriasComRegra = new Set(
    regras
      .filter((regra) => regra.tipo_evento === tipoEvento)
      .map((regra) => regra.categoria),
  )

  return [
    ...new Set(
      produtos
        .filter((produto) => !categoriasComRegra.has(produto.categoria))
        .map((produto) => produto.categoria),
    ),
  ]
}

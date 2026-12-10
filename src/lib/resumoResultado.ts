import type { ResultadoCalculo } from './calculo'

export function subtotalPorCategoria(
  resultado: ResultadoCalculo,
  categoria: string,
): number {
  return resultado.itens
    .filter((item) => item.produto.categoria === categoria)
    .reduce((subtotal, item) => subtotal + item.subtotal, 0)
}

export function custoMedioPorConvidado(
  total: number,
  adultos: number,
  criancas: number,
): number {
  const convidados = adultos + criancas
  if (
    !Number.isFinite(total) ||
    !Number.isFinite(convidados) ||
    convidados <= 0
  ) {
    return 0
  }

  return total / convidados
}

const formatadorMoeda = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
})

const formatadorQuantidade = new Intl.NumberFormat('pt-BR', {
  maximumFractionDigits: 1,
})

export function formatarMoeda(valor: number): string {
  return formatadorMoeda.format(valor)
}

export function formatarQuantidade(valor: number): string {
  return formatadorQuantidade.format(valor)
}

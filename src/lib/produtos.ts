import type { Categoria, Database } from './database.types'

export type Produto = Database['public']['Tables']['produtos']['Row']

export type SituacaoProduto = 'todos' | 'ativos' | 'inativos'
export type OrdenacaoProduto = 'nome' | 'preco'

export function normalizarTexto(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('pt-BR')
    .trim()
}

export function filtrarProdutos(
  produtos: Produto[],
  busca: string,
  categoria: 'todas' | Categoria,
  situacao: SituacaoProduto,
): Produto[] {
  const buscaNormalizada = normalizarTexto(busca)

  return produtos.filter((produto) => {
    if (categoria !== 'todas' && produto.categoria !== categoria) return false
    if (situacao === 'ativos' && !produto.ativo) return false
    if (situacao === 'inativos' && produto.ativo) return false
    if (
      buscaNormalizada &&
      !normalizarTexto(produto.nome).includes(buscaNormalizada)
    ) {
      return false
    }
    return true
  })
}

export function ordenarProdutos(
  produtos: Produto[],
  ordenacao: OrdenacaoProduto,
): Produto[] {
  return [...produtos].sort((a, b) => {
    if (ordenacao === 'preco') {
      return a.preco - b.preco || normalizarTexto(a.nome).localeCompare(normalizarTexto(b.nome))
    }
    return normalizarTexto(a.nome).localeCompare(normalizarTexto(b.nome), 'pt-BR')
  })
}

export function contarPorCategoria(
  produtos: Produto[],
): Record<Categoria, { total: number; ativos: number }> {
  const resultado: Record<Categoria, { total: number; ativos: number }> = {
    salgado: { total: 0, ativos: 0 },
    doce: { total: 0, ativos: 0 },
    bolo: { total: 0, ativos: 0 },
    bebida: { total: 0, ativos: 0 },
  }

  for (const produto of produtos) {
    resultado[produto.categoria].total += 1
    if (produto.ativo) resultado[produto.categoria].ativos += 1
  }

  return resultado
}

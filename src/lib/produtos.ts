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

export type DadosFormularioProduto = {
  nome: string
  categoria: Categoria
  rendimento: number
  passo: number
  preco: number
  ativo: boolean
}

export type ErrosFormularioProduto = Partial<
  Record<'nome' | 'categoria' | 'rendimento' | 'passo' | 'preco', string>
>

export function parseDecimalPtBr(texto: string): number | null {
  const valor = texto.trim()
  if (!valor) return null
  if (!/^(?=.*\d)[\d.,]+$/.test(valor)) return null
  if ((valor.match(/,/g)?.length ?? 0) > 1) return null
  if (
    valor.includes(',') &&
    (valor.match(/\./g)?.length ?? 0) > 1
  ) {
    return null
  }
  if (valor.includes('-') || valor.includes('Infinity') || /[^\d.,]/.test(valor)) {
    return null
  }

  let normalizado = valor
  if (valor.includes(',') && valor.includes('.')) {
    normalizado = valor.replace(/\./g, '').replace(',', '.')
  } else if (valor.includes(',')) {
    normalizado = valor.replace(',', '.')
  }

  const numero = Number(normalizado)
  if (!Number.isFinite(numero) || numero < 0) return null
  return numero
}

export function validarFormularioProduto(
  dados: {
    nome: string
    categoria: string
    rendimentoTexto: string
    passoTexto: string
    precoTexto: string
    ativo: boolean
  },
): {
  erros: ErrosFormularioProduto
  dados: DadosFormularioProduto | null
} {
  const erros: ErrosFormularioProduto = {}

  if (dados.nome.trim().length < 2 || dados.nome.trim().length > 80) {
    erros.nome = 'Informe um nome entre 2 e 80 caracteres.'
  }

  if (!['salgado', 'doce', 'bolo', 'bebida'].includes(dados.categoria)) {
    erros.categoria = 'Selecione uma categoria.'
  }

  const rendimento = parseDecimalPtBr(dados.rendimentoTexto)
  if (rendimento === null) {
    erros.rendimento = 'Informe um número válido.'
  } else if (rendimento <= 0 || rendimento > 100000) {
    erros.rendimento = 'O rendimento deve ser maior que 0 e até 100000.'
  }

  const passo = parseDecimalPtBr(dados.passoTexto)
  if (passo === null) {
    erros.passo = 'Informe um número válido.'
  } else if (passo <= 0) {
    erros.passo = 'O passo deve ser maior que 0.'
  }

  const preco = parseDecimalPtBr(dados.precoTexto)
  if (preco === null) {
    erros.preco = 'Informe um número válido.'
  } else if (preco < 0 || preco > 99999.99) {
    erros.preco = 'O preço deve estar entre R$ 0 e R$ 99.999,99.'
  }

  if (Object.keys(erros).length > 0) {
    return { erros, dados: null }
  }

  return {
    erros,
    dados: {
      nome: dados.nome.trim(),
      categoria: dados.categoria as Categoria,
      rendimento: rendimento as number,
      passo: passo as number,
      preco: preco as number,
      ativo: dados.ativo,
    },
  }
}

export function detectarNomeDuplicado(
  produtos: Produto[],
  nome: string,
  produtoId?: string,
): boolean {
  const normalizado = normalizarTexto(nome)
  return produtos.some(
    (produto) =>
      produto.id !== produtoId && normalizarTexto(produto.nome) === normalizado,
  )
}

export function eErroDePermissao(error: { code?: string; message?: string }): boolean {
  return (
    error.code === '42501' ||
    error.code === 'PGRST301' ||
    /permission|row-level security|rls|policy/i.test(error.message ?? '')
  )
}

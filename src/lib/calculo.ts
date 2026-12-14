export const PESO_CRIANCA = 0.6
export const MARGEM_SEGURANCA = 1.08
export const FATOR_DURACAO_MINIMO = 0.7
export const FATOR_DURACAO_MAXIMO = 1.5
export const QUANTIDADE_MAXIMA = 9999

export type EntradaCalculo = {
  adultos: number
  criancas: number
  comRefeicao: boolean
  duracaoHoras: number
}

export type RegraConsumo = {
  categoria: string
  fator_adulto_sem_refeicao: number
  fator_adulto_com_refeicao: number
}

export type ProdutoCalculo = {
  id: string
  nome: string
  categoria: string
  rendimento: number
  passo: number
  preco: number
  ativo: boolean
}

export type ItemCalculado = {
  produto: ProdutoCalculo
  quantidade: number
  subtotal: number
}

export type ResultadoCalculo = {
  itens: ItemCalculado[]
  total: number
}

export function filtrarProdutosAtivosParaCalculo(
  produtos: ProdutoCalculo[],
  categoria: string,
): ProdutoCalculo[] {
  return produtos.filter(
    (produto) => produto.ativo && produto.categoria === categoria,
  )
}

export function recalcularTotais(itens: ItemCalculado[]): ResultadoCalculo {
  const itensAtualizados = itens.map((item) => ({
    ...item,
    subtotal: item.quantidade * item.produto.preco,
  }))

  return {
    itens: itensAtualizados,
    total: itensAtualizados.reduce((total, item) => total + item.subtotal, 0),
  }
}

export function ajustarQuantidade(
  resultado: ResultadoCalculo,
  produtoId: string,
  quantidade: number,
): ResultadoCalculo {
  const quantidadeLimitada = Number.isFinite(quantidade)
    ? Math.min(QUANTIDADE_MAXIMA, Math.max(0, quantidade))
    : 0

  return recalcularTotais(
    resultado.itens.map((item) =>
      item.produto.id === produtoId
        ? {
            ...item,
            quantidade: normalizarQuantidade(
              quantidadeLimitada,
              item.produto.passo,
            ),
          }
        : item,
    ),
  )
}

function normalizarQuantidade(quantidade: number, passo: number): number {
  if (!Number.isFinite(passo) || passo <= 0) return quantidade
  const maximoDePassos = Math.floor(QUANTIDADE_MAXIMA / passo)
  const passos = Math.min(maximoDePassos, Math.round(quantidade / passo))
  return Number((passos * passo).toFixed(10))
}

export function calcular(
  entrada: EntradaCalculo,
  regras: RegraConsumo[],
  produtos: ProdutoCalculo[],
): ResultadoCalculo {
  if (entrada.adultos === 0 && entrada.criancas === 0) {
    return { itens: [], total: 0 }
  }

  const pessoasEquivalentes =
    entrada.adultos + entrada.criancas * PESO_CRIANCA
  const fatorDuracao = Math.min(
    FATOR_DURACAO_MAXIMO,
    Math.max(
      FATOR_DURACAO_MINIMO,
      entrada.duracaoHoras / 3,
    ),
  )
  const itens: ItemCalculado[] = []

  for (const regra of regras) {
    const fator = entrada.comRefeicao
      ? regra.fator_adulto_com_refeicao
      : regra.fator_adulto_sem_refeicao
    if (!Number.isFinite(fator) || fator <= 0) continue

    const produtosAtivos = filtrarProdutosAtivosParaCalculo(
      produtos,
      regra.categoria,
    )
    if (produtosAtivos.length === 0) continue

    const demandaPorProduto =
      (pessoasEquivalentes *
        fator *
        fatorDuracao *
        MARGEM_SEGURANCA) /
      produtosAtivos.length

    for (const produto of produtosAtivos) {
      const unidades = Number(
        (demandaPorProduto / produto.rendimento).toFixed(6),
      )
      const quantidade = Math.ceil(unidades / produto.passo) * produto.passo
      if (!Number.isFinite(quantidade) || quantidade <= 0) continue
      itens.push({
        produto,
        quantidade,
        subtotal: quantidade * produto.preco,
      })
    }
  }

  return {
    itens,
    total: itens.reduce((total, item) => total + item.subtotal, 0),
  }
}

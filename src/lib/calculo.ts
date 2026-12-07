export const PESO_CRIANCA = 0.6
export const MARGEM_SEGURANCA = 1.08
export const FATOR_DURACAO_MINIMO = 0.7
export const FATOR_DURACAO_MAXIMO = 1.5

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
    const produtosAtivos = produtos.filter(
      (produto) => produto.ativo && produto.categoria === regra.categoria,
    )
    if (produtosAtivos.length === 0) continue

    const fator = entrada.comRefeicao
      ? regra.fator_adulto_com_refeicao
      : regra.fator_adulto_sem_refeicao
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

import { describe, expect, it } from 'vitest'
import {
  ajustarQuantidade,
  calcular,
  filtrarProdutosAtivosParaCalculo,
  recalcularTotais,
  type ProdutoCalculo,
  type RegraConsumo,
} from './calculo'

const entradaBase = {
  adultos: 20,
  criancas: 0,
  comRefeicao: false,
  duracaoHoras: 3,
}

const produtosExemplo: ProdutoCalculo[] = [
  {
    id: 'salgado-1',
    nome: 'Salgado',
    categoria: 'salgado',
    rendimento: 100,
    passo: 0.5,
    preco: 90,
    ativo: true,
  },
  {
    id: 'doce-1',
    nome: 'Doce',
    categoria: 'doce',
    rendimento: 100,
    passo: 0.5,
    preco: 110,
    ativo: true,
  },
  {
    id: 'bolo-1',
    nome: 'Bolo',
    categoria: 'bolo',
    rendimento: 10,
    passo: 1,
    preco: 95,
    ativo: true,
  },
  {
    id: 'bebida-1',
    nome: 'Bebida',
    categoria: 'bebida',
    rendimento: 4,
    passo: 1,
    preco: 12,
    ativo: true,
  },
]

const regrasExemplo: RegraConsumo[] = [
  {
    categoria: 'salgado',
    fator_adulto_sem_refeicao: 18,
    fator_adulto_com_refeicao: 7,
  },
  {
    categoria: 'doce',
    fator_adulto_sem_refeicao: 5,
    fator_adulto_com_refeicao: 3,
  },
  {
    categoria: 'bolo',
    fator_adulto_sem_refeicao: 1,
    fator_adulto_com_refeicao: 1,
  },
  {
    categoria: 'bebida',
    fator_adulto_sem_refeicao: 1,
    fator_adulto_com_refeicao: 1,
  },
]

function quantidadesPorCategoria(
  resultado: ReturnType<typeof calcular>,
): Record<string, number> {
  return Object.fromEntries(
    resultado.itens.map(({ produto, quantidade }) => [
      produto.categoria,
      quantidade,
    ]),
  )
}

describe('calcular', () => {
  it('filtra produtos inativos antes de usar o produto no cálculo', () => {
    const resultado = filtrarProdutosAtivosParaCalculo(
      [...produtosExemplo, {
        ...produtosExemplo[0],
        id: 'salgado-inativo',
        ativo: false,
      }],
      'salgado',
    )

    expect(resultado.map((produto) => produto.id)).toEqual(['salgado-1'])
  })

  it('usa rendimento e passo de bolo de 1 kg e bebida de 2 L', () => {
    const produtos = [
      {
        ...produtosExemplo[0],
        id: 'bolo-1kg',
        nome: 'Bolo de 1 kg',
        categoria: 'bolo',
        rendimento: 10,
        passo: 1,
        preco: 100,
        ativo: true,
      },
      {
        ...produtosExemplo[0],
        id: 'bebida-2l',
        nome: 'Refrigerante 2 L',
        categoria: 'bebida',
        rendimento: 4,
        passo: 1,
        preco: 12,
        ativo: true,
      },
    ]
    const resultado = calcular(
      entradaBase,
      [
        { categoria: 'bolo', fator_adulto_sem_refeicao: 1, fator_adulto_com_refeicao: 1 },
        { categoria: 'bebida', fator_adulto_sem_refeicao: 1, fator_adulto_com_refeicao: 1 },
      ],
      produtos,
    )

    expect(resultado.itens.find((item) => item.produto.id === 'bolo-1kg')?.quantidade).toBe(3)
    expect(resultado.itens.find((item) => item.produto.id === 'bebida-2l')?.quantidade).toBe(6)
  })

  it('arredonda para cima quando o passo é maior que a demanda', () => {
    const resultado = calcular(
      { adultos: 1, criancas: 0, comRefeicao: false, duracaoHoras: 3 },
      [{ categoria: 'bebida', fator_adulto_sem_refeicao: 1, fator_adulto_com_refeicao: 1 }],
      [{
        ...produtosExemplo[0],
        id: 'bebida-passo-grande',
        categoria: 'bebida',
        rendimento: 4,
        passo: 2,
        preco: 12,
        ativo: true,
      }],
    )

    expect(resultado.itens[0].quantidade).toBe(2)
  })
  it('calcula as quantidades sem refeição para 20 adultos e 3 horas', () => {
    const resultado = calcular(entradaBase, regrasExemplo, produtosExemplo)

    expect(quantidadesPorCategoria(resultado)).toEqual({
      salgado: 4,
      doce: 1.5,
      bolo: 3,
      bebida: 6,
    })
  })

  it('remove categorias com fator zero e nunca gera quantidade zero', () => {
    const regrasComZeros = regrasExemplo.map((regra) =>
      regra.categoria === 'doce'
        ? { ...regra, fator_adulto_sem_refeicao: 0 }
        : regra,
    )

    const resultado = calcular(entradaBase, regrasComZeros, produtosExemplo)

    expect(resultado.itens.every((item) => item.quantidade > 0)).toBe(true)
    expect(resultado.itens.some((item) => item.produto.categoria === 'doce')).toBe(false)
  })

  describe('ajustarQuantidade', () => {
    it('recalcula subtotais e total, limita os valores e não altera o resultado original', () => {
      const resultadoOriginal = calcular(
        entradaBase,
        regrasExemplo,
        produtosExemplo,
      )
      const aumentado = ajustarQuantidade(
        resultadoOriginal,
        'salgado-1',
        4.26,
      )
      const salgadoAumentado = aumentado.itens.find(
        ({ produto }) => produto.id === 'salgado-1',
      )
      const salgadoOriginal = resultadoOriginal.itens.find(
        ({ produto }) => produto.id === 'salgado-1',
      )

      expect(salgadoAumentado?.quantidade).toBe(4.5)
      expect(salgadoAumentado?.subtotal).toBe(405)
      expect(aumentado.total).toBe(927)
      expect(salgadoOriginal?.quantidade).toBe(4)
      expect(resultadoOriginal.total).toBe(882)

      const removido = ajustarQuantidade(resultadoOriginal, 'salgado-1', -1)
      expect(
        removido.itens.find(({ produto }) => produto.id === 'salgado-1')
          ?.quantidade,
      ).toBe(0)
      expect(removido.total).toBe(522)

      const limitado = ajustarQuantidade(
        resultadoOriginal,
        'salgado-1',
        10000,
      )
      expect(
        limitado.itens.find(({ produto }) => produto.id === 'salgado-1')
          ?.quantidade,
      ).toBe(9999)
    })

    it('recalcula todos os subtotais a partir das quantidades atuais', () => {
      const resultadoOriginal = calcular(
        entradaBase,
        regrasExemplo,
        produtosExemplo,
      )
      const resultadoAjustado = ajustarQuantidade(
        resultadoOriginal,
        'salgado-1',
        4.5,
      )
      const recalculado = recalcularTotais(resultadoAjustado.itens)
      const semSalgado = recalcularTotais(
        resultadoAjustado.itens.filter(
          (item) => item.produto.id !== 'salgado-1',
        ),
      )

      expect(recalculado.total).toBe(927)
      expect(semSalgado.total).toBe(522)
      expect(semSalgado.itens).toHaveLength(3)
    })
  })

  it('reduz as quantidades com refeição quando o fator da categoria diminui', () => {
    const semRefeicao = calcular(entradaBase, regrasExemplo, produtosExemplo)
    const comRefeicao = calcular(
      { ...entradaBase, comRefeicao: true },
      regrasExemplo,
      produtosExemplo,
    )
    const sem = quantidadesPorCategoria(semRefeicao)
    const com = quantidadesPorCategoria(comRefeicao)

    expect(com.salgado).toBeLessThan(sem.salgado)
    expect(com.doce).toBeLessThan(sem.doce)
    expect(com.bolo).toBe(sem.bolo)
    expect(com.bebida).toBe(sem.bebida)
  })

  it('trata 10 adultos e 10 crianças como 16 adultos equivalentes', () => {
    const comCriancas = calcular(
      { ...entradaBase, adultos: 10, criancas: 10 },
      regrasExemplo,
      produtosExemplo,
    )
    const adultosEquivalentes = calcular(
      { ...entradaBase, adultos: 16 },
      regrasExemplo,
      produtosExemplo,
    )

    expect(comCriancas).toEqual(adultosEquivalentes)
  })

  it('calcula a demanda quando há somente crianças', () => {
    const resultado = calcular(
      { ...entradaBase, adultos: 0, criancas: 10 },
      regrasExemplo,
      produtosExemplo,
    )

    expect(quantidadesPorCategoria(resultado)).toEqual({
      salgado: 1.5,
      doce: 0.5,
      bolo: 1,
      bebida: 2,
    })
  })

  it('limita o fator de duração entre 0,7 e 1,5', () => {
    const umaHora = calcular(
      { ...entradaBase, duracaoHoras: 1 },
      regrasExemplo,
      produtosExemplo,
    )
    const oitoHoras = calcular(
      { ...entradaBase, duracaoHoras: 8 },
      regrasExemplo,
      produtosExemplo,
    )

    expect(quantidadesPorCategoria(umaHora)).toEqual({
      salgado: 3,
      doce: 1,
      bolo: 2,
      bebida: 4,
    })
    expect(quantidadesPorCategoria(oitoHoras)).toEqual({
      salgado: 6,
      doce: 2,
      bolo: 4,
      bebida: 9,
    })
  })

  it('divide a demanda igualmente entre produtos da mesma categoria', () => {
    const segundoSalgado: ProdutoCalculo = {
      ...produtosExemplo[0],
      id: 'salgado-2',
      nome: 'Outro salgado',
    }
    const resultado = calcular(
      entradaBase,
      regrasExemplo,
      [...produtosExemplo, segundoSalgado],
    )

    expect(
      resultado.itens
        .filter(({ produto }) => produto.categoria === 'salgado')
        .map(({ quantidade }) => quantidade),
    ).toEqual([2, 2])
  })

  it('ignora produtos inativos', () => {
    const produtoInativo: ProdutoCalculo = {
      ...produtosExemplo[0],
      id: 'salgado-inativo',
      nome: 'Salgado inativo',
      ativo: false,
    }
    const resultado = calcular(
      entradaBase,
      regrasExemplo,
      [...produtosExemplo, produtoInativo],
    )

    expect(resultado.itens).toHaveLength(4)
    expect(resultado.itens.some(({ produto }) => !produto.ativo)).toBe(false)
    expect(quantidadesPorCategoria(resultado).salgado).toBe(4)
  })

  it('retorna lista vazia e total zero quando não há convidados', () => {
    expect(
      calcular(
        { ...entradaBase, adultos: 0, criancas: 0 },
        regrasExemplo,
        produtosExemplo,
      ),
    ).toEqual({ itens: [], total: 0 })
  })

  it('calcula o total geral como a soma dos subtotais', () => {
    const resultado = calcular(entradaBase, regrasExemplo, produtosExemplo)

    expect(resultado.total).toBe(
      resultado.itens.reduce((total, item) => total + item.subtotal, 0),
    )
    expect(resultado.total).toBe(882)
  })

  it('arredonda as unidades para seis casas antes de elevar ao próximo passo', () => {
    const resultado = calcular(
      { adultos: 1, criancas: 0, comRefeicao: false, duracaoHoras: 3 },
      [{ categoria: 'salgado', fator_adulto_sem_refeicao: 0.9259262037037037, fator_adulto_com_refeicao: 1 }],
      [
        {
          ...produtosExemplo[0],
          rendimento: 1,
          passo: 1,
        },
      ],
    )

    expect(resultado.itens[0].quantidade).toBe(1)
  })
})

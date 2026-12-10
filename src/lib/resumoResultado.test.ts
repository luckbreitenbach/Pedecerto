import { describe, expect, it } from 'vitest'
import type { ResultadoCalculo } from './calculo'
import {
  custoMedioPorConvidado,
  subtotalPorCategoria,
} from './resumoResultado'

const resultado: ResultadoCalculo = {
  itens: [
    {
      produto: {
        id: 'coxinha',
        nome: 'Coxinha',
        categoria: 'salgado',
        rendimento: 100,
        passo: 0.5,
        preco: 90,
        ativo: true,
      },
      quantidade: 2,
      subtotal: 180,
    },
    {
      produto: {
        id: 'pastel',
        nome: 'Pastel',
        categoria: 'salgado',
        rendimento: 100,
        passo: 0.5,
        preco: 70,
        ativo: true,
      },
      quantidade: 1,
      subtotal: 70,
    },
    {
      produto: {
        id: 'brigadeiro',
        nome: 'Brigadeiro',
        categoria: 'doce',
        rendimento: 100,
        passo: 0.5,
        preco: 1,
        ativo: true,
      },
      quantidade: 1.5,
      subtotal: 1.5,
    },
  ],
  total: 251.5,
}

describe('subtotalPorCategoria', () => {
  it('soma os subtotais de todos os itens da categoria', () => {
    expect(subtotalPorCategoria(resultado, 'salgado')).toBe(250)
  })

  it('retorna zero para uma categoria sem itens', () => {
    expect(subtotalPorCategoria(resultado, 'bebida')).toBe(0)
  })
})

describe('custoMedioPorConvidado', () => {
  it('divide o total pelo número de adultos e crianças', () => {
    expect(custoMedioPorConvidado(250, 10, 5)).toBeCloseTo(16.6666666667)
  })

  it('retorna zero quando não há convidados', () => {
    expect(custoMedioPorConvidado(250, 0, 0)).toBe(0)
  })
})

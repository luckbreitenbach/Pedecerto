import { describe, expect, it } from 'vitest'
import type { ResultadoCalculo } from './calculo'
import {
  categoriasSemRegraParaEvento,
  resultadoValido,
  resultadoVazio,
  temCatalogoConfigurado,
} from './estadosResultado'

const resultadoValidoExemplo: ResultadoCalculo = {
  itens: [
    {
      produto: {
        id: '1',
        nome: 'Coxinha',
        categoria: 'salgado',
        rendimento: 10,
        passo: 0.1,
        preco: 75,
        ativo: true,
      },
      quantidade: 1,
      subtotal: 75,
    },
  ],
  total: 75,
}

describe('estados puros do resultado', () => {
  it('exige produtos ativos e regras para considerar o catálogo configurado', () => {
    expect(temCatalogoConfigurado([{ ativo: true }], [{}])).toBe(true)
    expect(temCatalogoConfigurado([], [{}])).toBe(false)
    expect(temCatalogoConfigurado([{ ativo: false }], [{}])).toBe(false)
    expect(temCatalogoConfigurado([{ ativo: true }], [])).toBe(false)
  })

  it('identifica resultados vazios por ausência de itens ou quantidades', () => {
    expect(resultadoVazio({ itens: [], total: 0 })).toBe(true)
    expect(
      resultadoVazio({
        itens: [{ ...resultadoValidoExemplo.itens[0], quantidade: 0, subtotal: 0 }],
        total: 0,
      }),
    ).toBe(true)
    expect(resultadoVazio(resultadoValidoExemplo)).toBe(false)
  })

  it('rejeita NaN e infinito em totais, quantidades e subtotais', () => {
    expect(resultadoValido(resultadoValidoExemplo)).toBe(true)
    expect(resultadoValido({ itens: [], total: Number.NaN })).toBe(false)
    expect(
      resultadoValido({
        itens: [
          { ...resultadoValidoExemplo.itens[0], subtotal: Number.POSITIVE_INFINITY },
        ],
        total: Number.POSITIVE_INFINITY,
      }),
    ).toBe(false)
  })

  it('lista categorias sem regra para o evento selecionado', () => {
    expect(
      categoriasSemRegraParaEvento(
        [
          { categoria: 'salgado' },
          { categoria: 'doce' },
          { categoria: 'salgado' },
        ],
        [{ categoria: 'salgado', tipo_evento: 'Aniversário' }],
        'Aniversário',
      ),
    ).toEqual(['doce'])
  })
})

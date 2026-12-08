import { describe, expect, it } from 'vitest'
import { formatarMoeda, formatarQuantidade } from './formatacao'

describe('formatadores pt-BR', () => {
  it('formata valores em reais com vírgula e duas casas decimais', () => {
    expect(formatarMoeda(1234.5)).toBe('R$\u00a01.234,50')
  })

  it('formata quantidades com vírgula e no máximo uma casa decimal', () => {
    expect(formatarQuantidade(1.5)).toBe('1,5')
    expect(formatarQuantidade(1.56)).toBe('1,6')
    expect(formatarQuantidade(2)).toBe('2')
  })
})

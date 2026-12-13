import { describe, expect, it } from 'vitest'
import type { Produto } from './produtos'
import {
  contarPorCategoria,
  detectarNomeDuplicado,
  filtrarProdutos,
  normalizarTexto,
  ordenarProdutos,
  parseDecimalPtBr,
  validarFormularioProduto,
} from './produtos'

function produto(overrides: Partial<Produto> = {}): Produto {
  return {
    id: 'produto-1',
    padaria_id: 'padaria-1',
    nome: 'Coxinha',
    categoria: 'salgado',
    rendimento: 100,
    passo: 0.5,
    preco: 90,
    ativo: true,
    ...overrides,
  }
}

describe('funcoes de produtos', () => {
  it('normaliza maiusculas e acentos', () => {
    expect(normalizarTexto('  PÃO de ló  ')).toBe('pao de lo')
  })

  it('filtra por nome normalizado, categoria e situacao', () => {
    const produtos = [
      produto({ id: '1', nome: 'Café Expresso', categoria: 'bebida' }),
      produto({ id: '2', nome: 'Brigadeiro', categoria: 'doce', ativo: false }),
      produto({ id: '3', nome: 'Coxinha', categoria: 'salgado', ativo: true }),
    ]

    expect(filtrarProdutos(produtos, 'cafe', 'bebida', 'ativos')).toHaveLength(1)
    expect(filtrarProdutos(produtos, 'brigadeiro', 'doce', 'inativos')).toHaveLength(1)
  })

  it('ordena sem alterar a lista original', () => {
    const produtos = [
      produto({ id: '1', nome: 'Risole', preco: 95 }),
      produto({ id: '2', nome: 'Brigadeiro', preco: 110 }),
    ]

    expect(ordenarProdutos(produtos, 'nome').map((item) => item.nome)).toEqual([
      'Brigadeiro',
      'Risole',
    ])
    expect(ordenarProdutos(produtos, 'preco').map((item) => item.nome)).toEqual([
      'Risole',
      'Brigadeiro',
    ])
    expect(produtos[0].nome).toBe('Risole')
  })

  it('conta totais e produtos ativos por categoria', () => {
    const produtos = [
      produto({ id: '1', categoria: 'bebida', ativo: true }),
      produto({ id: '2', categoria: 'bebida', ativo: false }),
      produto({ id: '3', categoria: 'doce', ativo: true }),
    ]

    expect(contarPorCategoria(produtos)).toEqual({
      salgado: { total: 0, ativos: 0 },
      doce: { total: 1, ativos: 1 },
      bolo: { total: 0, ativos: 0 },
      bebida: { total: 2, ativos: 1 },
    })
  })

  it('aceita decimais brasileiros e rejeita entradas invalidas', () => {
    expect(parseDecimalPtBr('0,5')).toBe(0.5)
    expect(parseDecimalPtBr('0.5')).toBe(0.5)
    expect(parseDecimalPtBr('1.234,56')).toBe(1234.56)
    expect(parseDecimalPtBr('texto')).toBeNull()
    expect(parseDecimalPtBr('-1')).toBeNull()
    expect(parseDecimalPtBr('NaN')).toBeNull()
    expect(parseDecimalPtBr('Infinity')).toBeNull()
  })

  it('valida nome, limites e numeros do formulario', () => {
    const resultado = validarFormularioProduto({
      nome: 'A',
      categoria: 'bebida',
      rendimentoTexto: '100001',
      passoTexto: '-0,5',
      precoTexto: '100000',
      ativo: true,
    })

    expect(resultado.dados).toBeNull()
    expect(resultado.erros.nome).toBeTruthy()
    expect(resultado.erros.rendimento).toBeTruthy()
    expect(resultado.erros.passo).toBeTruthy()
    expect(resultado.erros.preco).toBeTruthy()
  })

  it('detecta nome duplicado ignorando acentos maiusculas e o proprio id', () => {
    const produtos = [
      produto({ id: '1', nome: 'Café Especial' }),
      produto({ id: '2', nome: 'Brigadeiro' }),
    ]

    expect(detectarNomeDuplicado(produtos, 'CAFE especial')).toBe(true)
    expect(detectarNomeDuplicado(produtos, 'café especial', '1')).toBe(false)
  })
})

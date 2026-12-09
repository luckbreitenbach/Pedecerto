import { describe, expect, it } from 'vitest'
import type { ProdutoCalculo, RegraConsumo } from './calculo'
import { filtrarCatalogoSelecionado } from './selecaoCatalogo'

const produtos: ProdutoCalculo[] = [
  {
    id: 'coxinha',
    nome: 'Coxinha',
    categoria: 'salgado',
    rendimento: 10,
    passo: 1,
    preco: 5,
    ativo: true,
  },
  {
    id: 'risole',
    nome: 'Risole',
    categoria: 'salgado',
    rendimento: 10,
    passo: 1,
    preco: 6,
    ativo: true,
  },
  {
    id: 'brigadeiro',
    nome: 'Brigadeiro',
    categoria: 'doce',
    rendimento: 10,
    passo: 1,
    preco: 3,
    ativo: true,
  },
  {
    id: 'empada-inativa',
    nome: 'Empada inativa',
    categoria: 'salgado',
    rendimento: 10,
    passo: 1,
    preco: 7,
    ativo: false,
  },
]

const regras: RegraConsumo[] = [
  {
    categoria: 'salgado',
    fator_adulto_sem_refeicao: 10,
    fator_adulto_com_refeicao: 5,
  },
  {
    categoria: 'doce',
    fator_adulto_sem_refeicao: 4,
    fator_adulto_com_refeicao: 2,
  },
  {
    categoria: 'bolo',
    fator_adulto_sem_refeicao: 1,
    fator_adulto_com_refeicao: 1,
  },
]

describe('filtrarCatalogoSelecionado', () => {
  it('mantém apenas produtos marcados e regras das categorias incluídas', () => {
    const resultado = filtrarCatalogoSelecionado(produtos, regras, {
      categoriasAtivas: {
        salgado: true,
        doce: false,
        bolo: true,
        bebida: true,
      },
      produtoIds: ['risole', 'brigadeiro', 'empada-inativa'],
    })

    expect(resultado.produtos.map((produto) => produto.id)).toEqual(['risole'])
    expect(resultado.regras.map((regra) => regra.categoria)).toEqual([
      'salgado',
    ])
  })
})

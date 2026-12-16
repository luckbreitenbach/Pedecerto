import { describe, expect, it } from 'vitest'
import {
  montarModeloOrcamento,
  type EntradaModeloOrcamento,
} from './modeloOrcamento'

function entradaBase(
  ajustes: Partial<EntradaModeloOrcamento> = {},
): EntradaModeloOrcamento {
  return {
    id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
    padaria: { nome: 'Padaria Piloto', whatsapp: '51999998888' },
    emitidoEm: '2026-12-16T21:30:00Z',
    evento: {
      tipoEvento: 'aniversario',
      adultos: 20,
      criancas: 5,
      duracaoHoras: 3,
      comRefeicao: false,
    },
    itens: [
      { nome: 'Coxinha', categoria: 'salgado', quantidade: 1.5, valorUnitario: 90 },
      { nome: 'Bolinha de queijo', categoria: 'salgado', quantidade: 1.5, valorUnitario: 100 },
      { nome: 'Brigadeiro', categoria: 'doce', quantidade: 1, valorUnitario: 80 },
      { nome: 'Bolo de chocolate', categoria: 'bolo', quantidade: 2, valorUnitario: 120 },
      { nome: 'Refrigerante 2 L', categoria: 'bebida', quantidade: 6, valorUnitario: 14 },
    ],
    cliente: { nome: 'Maria Silva', contato: '51988887777' },
    ...ajustes,
  }
}

describe('montarModeloOrcamento', () => {
  it('agrupa os itens por categoria na ordem salgados, doces, bolos e bebidas', () => {
    const modelo = montarModeloOrcamento(
      entradaBase({
        itens: [
          { nome: 'Refrigerante 2 L', categoria: 'bebida', quantidade: 6, valorUnitario: 14 },
          { nome: 'Brigadeiro', categoria: 'doce', quantidade: 1, valorUnitario: 80 },
          { nome: 'Coxinha', categoria: 'salgado', quantidade: 1.5, valorUnitario: 90 },
          { nome: 'Bolo de chocolate', categoria: 'bolo', quantidade: 2, valorUnitario: 120 },
          { nome: 'Bolinha de queijo', categoria: 'salgado', quantidade: 1.5, valorUnitario: 100 },
        ],
      }),
    )

    expect(modelo.categorias.map((categoria) => categoria.rotulo)).toEqual([
      'Salgados',
      'Doces',
      'Bolos e tortas',
      'Bebidas',
    ])
    expect(
      modelo.categorias[0].itens.map((item) => item.nome),
    ).toEqual(['Coxinha', 'Bolinha de queijo'])
  })

  it('subtotais e total conferem com a soma dos itens', () => {
    const modelo = montarModeloOrcamento(entradaBase())

    const somaItens = modelo.categorias
      .flatMap((categoria) => categoria.itens)
      .reduce((soma, item) => soma + item.subtotal, 0)
    const somaCategorias = modelo.categorias.reduce(
      (soma, categoria) => soma + categoria.subtotal,
      0,
    )

    expect(modelo.categorias[0].subtotal).toBe(285)
    expect(modelo.total).toBe(somaItens)
    expect(modelo.total).toBe(somaCategorias)
    expect(modelo.total).toBe(285 + 80 + 240 + 84)
  })

  it('protocolo são os 8 primeiros caracteres do id em maiúsculas', () => {
    const modelo = montarModeloOrcamento(entradaBase())
    expect(modelo.protocolo).toBe('A1B2C3D4')
    expect(modelo.titulo).toBe('Orçamento')
  })

  it('omite crianças e duração quando não existirem', () => {
    const semCriancasNemDuracao = montarModeloOrcamento(
      entradaBase({
        evento: {
          tipoEvento: 'casamento',
          adultos: 50,
          comRefeicao: true,
        },
      }),
    )
    expect(semCriancasNemDuracao.evento.criancas).toBeUndefined()
    expect(semCriancasNemDuracao.evento.duracaoHoras).toBeUndefined()
    expect(semCriancasNemDuracao.evento.duracaoFormatada).toBeUndefined()
    expect(semCriancasNemDuracao.evento.resumo).toBe(
      'Casamento · 50 adultos · com refeição',
    )

    const comZero = montarModeloOrcamento(
      entradaBase({
        evento: {
          tipoEvento: 'aniversario',
          adultos: 20,
          criancas: 0,
          duracaoHoras: null,
          comRefeicao: false,
        },
      }),
    )
    expect(comZero.evento.criancas).toBeUndefined()
    expect(comZero.evento.duracaoHoras).toBeUndefined()
    expect(comZero.evento.resumo).toBe(
      'Aniversário · 20 adultos · sem refeição',
    )
  })

  it('resumo do evento traz tipo amigável, adultos, crianças, duração e refeição', () => {
    const modelo = montarModeloOrcamento(entradaBase())
    expect(modelo.evento.rotuloTipo).toBe('Aniversário')
    expect(modelo.evento.resumo).toBe(
      'Aniversário · 20 adultos · 5 crianças · 3 h · sem refeição',
    )

    const comRotuloDaRegra = montarModeloOrcamento(
      entradaBase({
        evento: {
          tipoEvento: 'festa_empresa',
          rotuloTipoEvento: 'Festa da empresa',
          adultos: 30,
          comRefeicao: true,
        },
      }),
    )
    expect(comRotuloDaRegra.evento.rotuloTipo).toBe('Festa da empresa')
  })

  it('omite itens com quantidade 0 e categorias que ficarem vazias', () => {
    const modelo = montarModeloOrcamento(
      entradaBase({
        itens: [
          { nome: 'Coxinha', categoria: 'salgado', quantidade: 0, valorUnitario: 90 },
          { nome: 'Brigadeiro', categoria: 'doce', quantidade: 1, valorUnitario: 80 },
        ],
      }),
    )

    expect(modelo.categorias).toHaveLength(1)
    expect(modelo.categorias[0].rotulo).toBe('Doces')
    expect(modelo.total).toBe(80)
  })

  it('formata reais com Intl pt-BR e quantidades com no máximo 1 casa decimal e vírgula', () => {
    const modelo = montarModeloOrcamento(
      entradaBase({
        itens: [
          {
            nome: 'Coxinha',
            categoria: 'salgado',
            quantidade: 1.5,
            valorUnitario: 1234.5,
          },
          {
            nome: 'Brigadeiro',
            categoria: 'doce',
            quantidade: 2,
            valorUnitario: 80,
          },
        ],
      }),
    )

    const [coxinha] = modelo.categorias[0].itens
    expect(coxinha.quantidadeFormatada).toBe('1,5')
    expect(coxinha.valorUnitarioFormatado).toBe('R$ 1.234,50')
    expect(coxinha.subtotalFormatado).toBe('R$ 1.851,75')
    expect(modelo.categorias[1].itens[0].quantidadeFormatada).toBe('2')
    expect(modelo.totalFormatado).toBe('R$ 2.011,75')
  })

  it('bloco do cliente só aparece quando nome ou contato são informados', () => {
    const comCliente = montarModeloOrcamento(entradaBase())
    expect(comCliente.cliente).toEqual({
      nome: 'Maria Silva',
      contato: '51988887777',
    })

    const semCliente = montarModeloOrcamento(
      entradaBase({ cliente: undefined }),
    )
    expect(semCliente.cliente).toBeUndefined()

    const clienteVazio = montarModeloOrcamento(
      entradaBase({ cliente: { nome: '  ', contato: null } }),
    )
    expect(clienteVazio.cliente).toBeUndefined()

    const soNome = montarModeloOrcamento(
      entradaBase({ cliente: { nome: 'Maria Silva' } }),
    )
    expect(soNome.cliente).toEqual({ nome: 'Maria Silva', contato: undefined })
  })

  it('formata o WhatsApp da padaria e omite quando ausente ou inválido', () => {
    expect(montarModeloOrcamento(entradaBase()).whatsappFormatado).toBe(
      '(51) 99999-8888',
    )
    expect(
      montarModeloOrcamento(
        entradaBase({ padaria: { nome: 'Padaria Piloto', whatsapp: null } }),
      ).whatsappFormatado,
    ).toBeUndefined()
    expect(
      montarModeloOrcamento(
        entradaBase({ padaria: { nome: 'Padaria Piloto', whatsapp: '123' } }),
      ).whatsappFormatado,
    ).toBeUndefined()
  })

  it('data e hora de emissão no fuso America/Sao_Paulo', () => {
    const modelo = montarModeloOrcamento(entradaBase())
    // 21:30 UTC = 18:30 em São Paulo (UTC-3).
    expect(modelo.emitidoEm).toEqual({
      data: '16/12/2026',
      hora: '18:30',
      texto: '16/12/2026 às 18:30',
    })
  })

  it('rodapé traz o aviso de valores estimados e de que não é contrato', () => {
    const modelo = montarModeloOrcamento(entradaBase())
    expect(modelo.rodape.avisoValores).toBe(
      'Valores estimados com base na quantidade de convidados. A padaria confirma o preço final.',
    )
    expect(modelo.rodape.avisoContrato).toContain('não é um contrato')
  })

  it('funciona com 50 itens', () => {
    const itens = Array.from({ length: 50 }, (_, indice) => ({
      nome: `Produto ${indice + 1}`,
      categoria: ['salgado', 'doce', 'bolo', 'bebida'][indice % 4],
      quantidade: 1,
      valorUnitario: 10,
    }))
    const modelo = montarModeloOrcamento(entradaBase({ itens }))
    const totalItens = modelo.categorias.reduce(
      (soma, categoria) => soma + categoria.itens.length,
      0,
    )
    expect(totalItens).toBe(50)
    expect(modelo.total).toBe(500)
  })
})

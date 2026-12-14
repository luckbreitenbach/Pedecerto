import { describe, expect, it } from 'vitest'
import {
  filtrarPedidos,
  formatarDataPedido,
  formatarProtocolo,
  normalizarBusca,
  paginarPedidos,
  type PedidoLista,
} from './pedidos'

const pedidos: PedidoLista[] = [
  {
    id: 'ABCDEF12-3456-4abc-8def-123456789abc',
    tipo_evento: 'churrasco',
    adultos: 10,
    criancas: 2,
    com_refeicao: false,
    total: 500,
    nome_cliente: 'José da Silva',
    criado_em: '2026-12-14T14:00:00Z',
  },
  {
    id: '12345678-0000-4000-8000-000000000000',
    tipo_evento: 'aniversario',
    adultos: 20,
    criancas: 0,
    com_refeicao: true,
    total: 900,
    nome_cliente: 'Maria Souza',
    criado_em: '2026-12-13T14:00:00Z',
  },
]

describe('funções puras de pedidos', () => {
  it('normaliza busca sem acentos e maiúsculas', () => {
    expect(normalizarBusca('  JOSÉ  ')).toBe('jose')
  })

  it('formata protocolo e data no fuso de São Paulo', () => {
    expect(formatarProtocolo(pedidos[0].id)).toBe('ABCDEF12')
    expect(formatarDataPedido('2026-12-14T14:00:00Z')).toEqual({
      data: '14/12/2026',
      hora: '11:00',
    })
  })

  it('filtra por evento, nome e protocolo sem diferenciar acentos', () => {
    expect(
      filtrarPedidos(pedidos, {
        periodo: 'todos',
        tipoEvento: 'churrasco',
        busca: '',
      }),
    ).toEqual([pedidos[0]])
    expect(
      filtrarPedidos(pedidos, {
        periodo: 'todos',
        tipoEvento: 'todos',
        busca: 'jose',
      }),
    ).toEqual([pedidos[0]])
    expect(
      filtrarPedidos(pedidos, {
        periodo: 'todos',
        tipoEvento: 'todos',
        busca: '12345678',
      }),
    ).toEqual([pedidos[1]])
  })

  it('pagina em grupos de 20', () => {
    const muitos = Array.from({ length: 45 }, (_, indice) => ({
      ...pedidos[0],
      id: String(indice).padStart(8, '0'),
    }))
    expect(paginarPedidos(muitos, 1)).toHaveLength(20)
    expect(paginarPedidos(muitos, 2)).toHaveLength(20)
    expect(paginarPedidos(muitos, 3)).toHaveLength(5)
  })
})

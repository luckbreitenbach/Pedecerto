import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { getSupabaseClient } from '../../lib/supabase'
import { PedidoDetalhePage } from './PedidoDetalhePage'
import { PedidosPage } from './PedidosPage'

vi.mock('../../lib/supabase', () => ({
  getSupabaseClient: vi.fn(),
}))

const mockGetSupabase = vi.mocked(getSupabaseClient)

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

function queryEncadeada(resultado: unknown) {
  const query: Record<string, unknown> = {}
  query.select = vi.fn(() => query)
  query.eq = vi.fn(() => query)
  query.then = (
    resolve: (valor: unknown) => unknown,
    reject?: (erro: unknown) => unknown,
  ) => Promise.resolve(resultado).then(resolve, reject)
  query.order = vi.fn().mockResolvedValue(resultado)
  query.in = vi.fn().mockResolvedValue(resultado)
  query.maybeSingle = vi.fn().mockResolvedValue(resultado)
  return query
}

describe('páginas administrativas de pedidos', () => {
  it('lista apenas pedidos da padaria e mostra rótulo do evento', async () => {
    const pedidosQuery = queryEncadeada({
      data: [{
        id: 'ABCDEF12-3456-4abc-8def-123456789abc',
        tipo_evento: 'churrasco',
        adultos: 10,
        criancas: 2,
        com_refeicao: false,
        total: 500,
        nome_cliente: 'José da Silva',
        criado_em: '2026-12-14T14:00:00Z',
      }],
      error: null,
    })
    const regrasQuery = queryEncadeada({
      data: [{
        tipo_evento: 'churrasco',
        rotulo: 'Churrasco corporativo',
      }],
      error: null,
    })

    mockGetSupabase.mockReturnValue({
      from: vi.fn((tabela: string) =>
        tabela === 'orcamentos' ? pedidosQuery : regrasQuery,
      ),
    } as never)

    render(
      <MemoryRouter initialEntries={['/admin/pedidos']}>
        <Routes>
          <Route
            path="/admin/pedidos"
            element={<PedidosPage padariaId="padaria-1" slugPadaria="piloto" />}
          />
        </Routes>
      </MemoryRouter>,
    )

    expect((await screen.findAllByText('José da Silva')).length).toBeGreaterThan(0)
    expect(screen.getAllByText('Churrasco corporativo').length).toBeGreaterThan(0)
    expect(pedidosQuery.eq).toHaveBeenCalledWith('padaria_id', 'padaria-1')
  })

  it('não revela pedido de outra padaria', async () => {
    const pedidoQuery = queryEncadeada({
      data: null,
      error: null,
    })
    mockGetSupabase.mockReturnValue({
      from: vi.fn(() => pedidoQuery),
    } as never)

    render(
      <MemoryRouter initialEntries={['/admin/pedidos/outro']}>
        <Routes>
          <Route
            path="/admin/pedidos/:id"
            element={<PedidoDetalhePage padariaId="padaria-1" />}
          />
        </Routes>
      </MemoryRouter>,
    )

    expect(await screen.findByText('Pedido não encontrado')).toBeTruthy()
  })

  it('agrupa itens do pedido por produto e categoria', async () => {
    const pedidoQuery = queryEncadeada({
      data: {
        id: 'pedido-1',
        tipo_evento: 'aniversario',
        adultos: 20,
        criancas: 0,
        com_refeicao: false,
        total: 75,
        nome_cliente: 'Cliente Teste',
        contato_cliente: '11999999999',
        criado_em: '2026-12-14T14:00:00Z',
      },
      error: null,
    })
    const itensQuery = queryEncadeada({
      data: [{
        id: 'item-1',
        produto_id: 'produto-1',
        quantidade: 2,
        subtotal: 150,
      }],
      error: null,
    })
    const produtosQuery = queryEncadeada({
      data: [{
        id: 'produto-1',
        nome: 'Coxinha',
        categoria: 'salgado',
      }],
      error: null,
    })
    const regrasQuery = queryEncadeada({
      data: { tipo_evento: 'aniversario', rotulo: null },
      error: null,
    })

    mockGetSupabase.mockReturnValue({
      from: vi.fn((tabela: string) => {
        if (tabela === 'orcamentos') return pedidoQuery
        if (tabela === 'itens_orcamento') return itensQuery
        if (tabela === 'produtos') return produtosQuery
        return regrasQuery
      }),
    } as never)

    render(
      <MemoryRouter initialEntries={['/admin/pedidos/pedido-1']}>
        <Routes>
          <Route
            path="/admin/pedidos/:id"
            element={<PedidoDetalhePage padariaId="padaria-1" />}
          />
        </Routes>
      </MemoryRouter>,
    )

    // Nome, item e categoria aparecem na tela e no documento de impressão.
    expect((await screen.findAllByText('Cliente Teste')).length).toBeGreaterThan(0)
    expect(screen.getAllByText('Coxinha').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Salgados').length).toBeGreaterThan(0)
  })

  it('mostra WhatsApp para celular e mailto para e-mail', async () => {
    const pedidoQuery = queryEncadeada({
      data: {
        id: 'abcdef1234567890',
        tipo_evento: 'aniversario',
        adultos: 20,
        criancas: 0,
        com_refeicao: false,
        total: 882,
        nome_cliente: 'Maria',
        contato_cliente: '(51) 99999-9999',
        criado_em: '2026-12-14T14:00:00Z',
      },
      error: null,
    })
    const itensQuery = queryEncadeada({ data: [], error: null })
    const regrasQuery = queryEncadeada({
      data: { tipo_evento: 'aniversario', rotulo: 'Aniversário' },
      error: null,
    })
    mockGetSupabase.mockReturnValue({
      from: vi.fn((tabela: string) => {
        if (tabela === 'orcamentos') return pedidoQuery
        if (tabela === 'itens_orcamento') return itensQuery
        return regrasQuery
      }),
    } as never)

    render(
      <MemoryRouter initialEntries={['/admin/pedidos/pedido-1']}>
        <Routes>
          <Route
            path="/admin/pedidos/:id"
            element={
              <PedidoDetalhePage
                padariaId="padaria-1"
                padariaNome="Padaria Central"
              />
            }
          />
        </Routes>
      </MemoryRouter>,
    )

    const link = await screen.findByRole('link', {
      name: 'Chamar o cliente no WhatsApp, abre em uma nova aba',
    })
    expect(link.getAttribute('href')).toContain('https://wa.me/5551999999999?text=')
    expect(link.getAttribute('target')).toBe('_blank')
  })

  it('mostra responder por e-mail para contato de e-mail', async () => {
    const pedidoQuery = queryEncadeada({
      data: {
        id: 'abcdef1234567890',
        tipo_evento: 'aniversario',
        adultos: 20,
        criancas: 0,
        com_refeicao: false,
        total: 882,
        nome_cliente: 'Maria',
        contato_cliente: 'maria@example.com',
        criado_em: '2026-12-14T14:00:00Z',
      },
      error: null,
    })
    const itensQuery = queryEncadeada({ data: [], error: null })
    const regrasQuery = queryEncadeada({
      data: { tipo_evento: 'aniversario', rotulo: 'Aniversário' },
      error: null,
    })
    mockGetSupabase.mockReturnValue({
      from: vi.fn((tabela: string) => {
        if (tabela === 'orcamentos') return pedidoQuery
        if (tabela === 'itens_orcamento') return itensQuery
        return regrasQuery
      }),
    } as never)

    render(
      <MemoryRouter initialEntries={['/admin/pedidos/pedido-1']}>
        <Routes>
          <Route
            path="/admin/pedidos/:id"
            element={<PedidoDetalhePage padariaId="padaria-1" />}
          />
        </Routes>
      </MemoryRouter>,
    )

    const link = await screen.findByRole('link', {
      name: 'Responder por e-mail',
    })
    expect(link.getAttribute('href')).toContain('mailto:maria@example.com?subject=')
  })

  it('mostra imprimir no detalhe com os mesmos itens e total do pedido', async () => {
    const pedidoQuery = queryEncadeada({
      data: {
        id: 'ab12cd34-5678-4abc-8def-123456789abc',
        tipo_evento: 'aniversario',
        adultos: 20,
        criancas: 0,
        com_refeicao: false,
        total: 150,
        nome_cliente: 'Cliente Teste',
        contato_cliente: '(51) 99999-9999',
        criado_em: '2026-12-14T14:00:00Z',
      },
      error: null,
    })
    const itensQuery = queryEncadeada({
      data: [{
        id: 'item-1',
        produto_id: 'produto-1',
        quantidade: 2,
        subtotal: 150,
      }],
      error: null,
    })
    const produtosQuery = queryEncadeada({
      data: [{
        id: 'produto-1',
        nome: 'Coxinha',
        categoria: 'salgado',
      }],
      error: null,
    })
    const regrasQuery = queryEncadeada({
      data: { tipo_evento: 'aniversario', rotulo: 'Aniversário' },
      error: null,
    })
    mockGetSupabase.mockReturnValue({
      from: vi.fn((tabela: string) => {
        if (tabela === 'orcamentos') return pedidoQuery
        if (tabela === 'itens_orcamento') return itensQuery
        if (tabela === 'produtos') return produtosQuery
        return regrasQuery
      }),
    } as never)
    document.title = 'Painel Pedecerto'
    let tituloNaImpressao = ''
    vi.spyOn(window, 'print').mockImplementation(() => {
      tituloNaImpressao = document.title
    })

    const { container } = render(
      <MemoryRouter initialEntries={['/admin/pedidos/ab12cd34']}>
        <Routes>
          <Route
            path="/admin/pedidos/:id"
            element={
              <PedidoDetalhePage
                padariaId="padaria-1"
                padariaNome="Pão da Vila"
                padariaWhatsapp="(51) 99999-8888"
              />
            }
          />
        </Routes>
      </MemoryRouter>,
    )

    const botao = await screen.findByRole('button', {
      name: 'Imprimir ou salvar em PDF',
    })
    expect(
      screen.getByRole('button', { name: 'Baixar PDF' }),
    ).toBeTruthy()
    const area = container.querySelector('.area-impressao-orcamento')
    expect(area?.textContent).toContain('Coxinha')
    expect(area?.textContent).toMatch(/R\$\s150,00/)
    expect(area?.textContent).toContain('AB12CD34')
    expect(area?.textContent).toContain('Cliente Teste')

    fireEvent.click(botao)
    expect(tituloNaImpressao).toBe('Orcamento-AB12CD34-PaoDaVila')
    fireEvent(window, new Event('afterprint'))
    expect(document.title).toBe('Painel Pedecerto')
  })
})

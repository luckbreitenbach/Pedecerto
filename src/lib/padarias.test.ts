import { beforeEach, describe, expect, it, vi } from 'vitest'
import { buscarCatalogoPadaria, criarCatalogoFicticio } from './padarias'
import { getSupabaseClient } from './supabase'

vi.mock('./supabase', () => ({
  getSupabaseClient: vi.fn(),
}))

const mockGetSupabase = vi.mocked(getSupabaseClient)

beforeEach(() => {
  vi.clearAllMocks()
})

describe('catálogo fictício', () => {
  it('retorna um catálogo completo pela rota ficticia', async () => {
    const catalogo = await buscarCatalogoPadaria('ficticia')

    expect(catalogo?.padaria.nome).toBe('Padaria Fictícia Demo')
    expect(catalogo?.produtos.length).toBeGreaterThan(0)
    expect(catalogo?.regras).toHaveLength(4)
  })

  it('não compartilha dados mutáveis entre chamadas', () => {
    const primeiro = criarCatalogoFicticio()
    primeiro.produtos[0].nome = 'Alterado'

    const segundo = criarCatalogoFicticio()

    expect(segundo.produtos[0].nome).toBe('Coxinha de frango')
  })

  it('integra regras atualizadas do Supabase com rótulo e fator para o cliente', async () => {
    const padariaQuery = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: {
          id: 'padaria-piloto',
          nome: 'Padaria Piloto',
          slug: 'piloto',
          whatsapp: null,
        },
        error: null,
      }),
    }
    const produtosQuery = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn(),
    }
    produtosQuery.order
      .mockReturnValueOnce(produtosQuery)
      .mockResolvedValueOnce({
        data: [
          {
            id: 'produto-salgado',
            nome: 'Coxinha',
            categoria: 'salgado',
            rendimento: 10,
            passo: 0.5,
            preco: 75,
            ativo: true,
          },
        ],
        error: null,
      })
    const regrasQuery = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      then: undefined as unknown,
    }
    const regrasFinalQuery = Promise.resolve({
      data: [
        {
          id: 'regra-churrasco',
          padaria_id: 'padaria-piloto',
          tipo_evento: 'churrasco_corporativo',
          rotulo: 'Churrasco corporativo',
          categoria: 'salgado',
          fator_adulto_sem_refeicao: 21,
          fator_adulto_com_refeicao: 14,
        },
      ],
      error: null,
    })
    regrasQuery.order
      .mockReturnValueOnce(regrasQuery)
      .mockReturnValueOnce(regrasFinalQuery)

    const supabase = {
      from: vi.fn((tabela: string) => {
        if (tabela === 'padarias') return padariaQuery
        if (tabela === 'produtos') return produtosQuery
        return regrasQuery
      }),
    }
    mockGetSupabase.mockReturnValue(supabase as never)

    const catalogo = await buscarCatalogoPadaria('piloto')

    expect(catalogo?.regras).toHaveLength(1)
    expect(catalogo?.regras[0]).toMatchObject({
      tipo_evento: 'churrasco_corporativo',
      rotulo: 'Churrasco corporativo',
      fator_adulto_sem_refeicao: 21,
    })
    expect(regrasQuery.select).toHaveBeenCalledWith(
      'id, padaria_id, tipo_evento, rotulo, categoria, fator_adulto_sem_refeicao, fator_adulto_com_refeicao',
    )
  })
})

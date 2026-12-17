import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { buscarCatalogoPadaria, criarCatalogoFicticio } from './padarias'

beforeEach(() => {
  vi.clearAllMocks()
  vi.stubEnv('VITE_SUPABASE_URL', 'https://exemplo.supabase.co')
  vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'chave-anon-de-teste')
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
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
    const chamadas: string[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        chamadas.push(url)
        const corpo = url.includes('/rest/v1/padarias')
          ? [
              {
                id: 'padaria-piloto',
                nome: 'Padaria Piloto',
                slug: 'piloto',
                whatsapp: null,
              },
            ]
          : url.includes('/rest/v1/produtos')
            ? [
                {
                  id: 'produto-salgado',
                  nome: 'Coxinha',
                  categoria: 'salgado',
                  rendimento: 10,
                  passo: 0.5,
                  preco: 75,
                  ativo: true,
                  padarias: { slug: 'piloto' },
                },
              ]
            : [
                {
                  id: 'regra-churrasco',
                  padaria_id: 'padaria-piloto',
                  tipo_evento: 'churrasco_corporativo',
                  rotulo: 'Churrasco corporativo',
                  categoria: 'salgado',
                  fator_adulto_sem_refeicao: 21,
                  fator_adulto_com_refeicao: 14,
                  padarias: { slug: 'piloto' },
                },
              ]
        return {
          ok: true,
          status: 200,
          json: async () => corpo,
        } as Response
      }),
    )

    const catalogo = await buscarCatalogoPadaria('piloto')

    expect(catalogo?.regras).toHaveLength(1)
    expect(catalogo?.regras[0]).toMatchObject({
      tipo_evento: 'churrasco_corporativo',
      rotulo: 'Churrasco corporativo',
      fator_adulto_sem_refeicao: 21,
    })
    // O join embutido não vaza para o modelo usado pela página.
    expect(catalogo?.produtos[0]).not.toHaveProperty('padarias')
    expect(catalogo?.regras[0]).not.toHaveProperty('padarias')
    // Três leituras públicas em paralelo, filtradas pelo slug.
    expect(chamadas).toHaveLength(3)
    const regrasUrl = chamadas.find((url) => url.includes('regras_consumo'))
    expect(decodeURIComponent(regrasUrl ?? '')).toContain(
      'select=id,padaria_id,tipo_evento,rotulo,categoria,fator_adulto_sem_refeicao,fator_adulto_com_refeicao,padarias!inner(slug)',
    )
    expect(decodeURIComponent(regrasUrl ?? '')).toContain(
      'padarias.slug=eq.piloto',
    )
  })

  it('retorna null para slug inexistente', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: true,
        status: 200,
        json: async () => [],
      }) as unknown as Response),
    )

    await expect(buscarCatalogoPadaria('nao-existe')).resolves.toBeNull()
  })
})

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { buscarPublico, chamarRpcPublica } from './restPublico'

beforeEach(() => {
  vi.stubEnv('VITE_SUPABASE_URL', 'https://exemplo.supabase.co/')
  vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'chave-anon-de-teste')
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('restPublico', () => {
  it('busca com apikey e Authorization da chave anon', async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => [{ id: '1' }],
    }) as unknown as Response)
    vi.stubGlobal('fetch', fetchMock)

    const dados = await buscarPublico('padarias', {
      select: 'id,nome',
      slug: 'eq.piloto',
    })

    expect(dados).toEqual([{ id: '1' }])
    const [url, opcoes] = fetchMock.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ]
    expect(url).toBe(
      'https://exemplo.supabase.co/rest/v1/padarias?select=id%2Cnome&slug=eq.piloto',
    )
    expect(opcoes.headers).toMatchObject({
      apikey: 'chave-anon-de-teste',
      Authorization: 'Bearer chave-anon-de-teste',
    })
  })

  it('chama a RPC com POST JSON e propaga a mensagem de erro', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 204,
        json: async () => null,
      } as unknown as Response)
      .mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: async () => ({ message: 'itens inválidos' }),
      } as unknown as Response)
    vi.stubGlobal('fetch', fetchMock)

    await chamarRpcPublica('criar_orcamento', { p_id: 'abc' })
    const [url, opcoes] = fetchMock.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ]
    expect(url).toBe(
      'https://exemplo.supabase.co/rest/v1/rpc/criar_orcamento',
    )
    expect(opcoes.method).toBe('POST')
    expect(opcoes.body).toBe(JSON.stringify({ p_id: 'abc' }))

    await expect(
      chamarRpcPublica('criar_orcamento', { p_id: 'abc' }),
    ).rejects.toThrow('itens inválidos')
  })
})

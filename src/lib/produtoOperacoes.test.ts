import { describe, expect, it, vi } from 'vitest'
import type { getSupabaseClient } from './supabase'
import { excluirProduto, salvarProduto } from './produtoOperacoes'
import { eErroDePermissao } from './produtos'

function mockProdutoSupabase(resultado: { data?: unknown; error: unknown }) {
  const single = vi.fn().mockResolvedValue(resultado)
  const select = vi.fn(() => ({ single }))
  const eqPadaria = vi.fn(() => ({ select }))
  const eqId = vi.fn(() => ({ eq: eqPadaria, select }))
  const update = vi.fn(() => ({ eq: eqId }))
  const insert = vi.fn(() => ({ select }))
  const eqDeleteFinal = vi.fn().mockResolvedValue(resultado)
  const eqDeletePrimeiro = vi.fn(() => ({ eq: eqDeleteFinal }))
  const deleteProduto = vi.fn(() => ({ eq: eqDeletePrimeiro }))
  const from = vi.fn(() => ({ update, insert, delete: deleteProduto }))

  return {
    supabase: { from } as unknown as ReturnType<typeof getSupabaseClient>,
    update,
    insert,
  }
}

const dados = {
  nome: 'Coxinha',
  categoria: 'salgado' as const,
  rendimento: 100,
  passo: 0.5,
  preco: 90,
  ativo: true,
}

describe('produtoOperacoes', () => {
  it('cria produto com padaria_id e retorna sucesso', async () => {
    const mock = mockProdutoSupabase({ data: { id: 'produto-1' }, error: null })
    const resposta = await salvarProduto(mock.supabase, 'padaria-1', dados)
    expect(mock.insert).toHaveBeenCalledWith({
      ...dados,
      padaria_id: 'padaria-1',
    })
    expect(resposta.error).toBeNull()
  })

  it('edita sem alterar padaria_id', async () => {
    const mock = mockProdutoSupabase({ data: { id: 'produto-1' }, error: null })
    await salvarProduto(mock.supabase, 'padaria-1', dados, 'produto-1')
    expect(mock.update).toHaveBeenCalledWith(dados)
  })

  it('identifica erro de permissao', () => {
    expect(eErroDePermissao({ code: '42501', message: 'permission denied' })).toBe(true)
  })

  it('expõe o código 23503 ao excluir produto usado', async () => {
    const mock = mockProdutoSupabase({
      data: null,
      error: { code: '23503', message: 'foreign key violation' },
    })
    const resposta = await excluirProduto(mock.supabase, 'padaria-1', 'produto-1')
    expect(resposta.error).toEqual({
      code: '23503',
      message: 'foreign key violation',
    })
  })
})

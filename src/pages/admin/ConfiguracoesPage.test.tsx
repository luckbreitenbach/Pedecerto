import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { getSupabaseClient } from '../../lib/supabase'
import { ConfiguracoesPage } from './ConfiguracoesPage'

vi.mock('../../lib/supabase', () => ({
  getSupabaseClient: vi.fn(),
}))

const mockGetSupabase = vi.mocked(getSupabaseClient)

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('ConfiguracoesPage', () => {
  it('salva somente nome e whatsapp normalizado da padaria do dono', async () => {
    const query = {
      update: vi.fn().mockReturnThis(),
      eq: vi.fn(),
    }
    query.eq
      .mockReturnValueOnce(query)
      .mockResolvedValueOnce({ error: null })
    mockGetSupabase.mockReturnValue({
      from: vi.fn(() => query),
    } as never)
    const atualizada = vi.fn()

    render(
      <ConfiguracoesPage
        padariaId="padaria-1"
        ownerId="owner-1"
        nomeInicial="Padaria"
        whatsappInicial={null}
        slug="piloto"
        onPadariaAtualizada={atualizada}
      />,
    )

    fireEvent.change(screen.getByLabelText('Nome da padaria'), {
      target: { value: 'Padaria Central' },
    })
    fireEvent.change(screen.getByLabelText('WhatsApp para receber pedidos'), {
      target: { value: '(51) 99999-9999' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))

    expect(await screen.findByText('Configurações salvas.')).toBeTruthy()
    expect(query.update).toHaveBeenCalledWith({
      nome: 'Padaria Central',
      whatsapp: '5551999999999',
    })
    expect(query.eq).toHaveBeenCalledWith('id', 'padaria-1')
    expect(query.eq).toHaveBeenCalledWith('owner_id', 'owner-1')
  })

  it('rejeita telefone fixo e oferece testar celular válido', () => {
    render(
      <ConfiguracoesPage
        padariaId="padaria-1"
        ownerId="owner-1"
        nomeInicial="Padaria"
        whatsappInicial="555133334444"
        slug="piloto"
        onPadariaAtualizada={vi.fn()}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    expect(screen.getByText(
      'Este número é fixo. Cadastre um celular com WhatsApp.',
    )).toBeTruthy()
  })
})

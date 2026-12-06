import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { listarPadarias } from '../lib/padarias'
import { HomePage } from './HomePage'

vi.mock('../lib/padarias', () => ({
  listarPadarias: vi.fn(),
}))

const mockListarPadarias = vi.mocked(listarPadarias)

describe('HomePage', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('lists bakeries with links to their public catalogs', async () => {
    mockListarPadarias.mockResolvedValue([
      {
        id: 'bakery-1',
        nome: 'Pão da Vila',
        slug: 'pao-da-vila',
        whatsapp: null,
      },
    ])

    render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>,
    )

    const bakeryLink = await screen.findByRole('link', { name: /Pão da Vila/ })
    expect(bakeryLink.getAttribute('href')).toBe('/pao-da-vila')
  })

  it('shows a readable error when loading bakeries fails', async () => {
    mockListarPadarias.mockRejectedValue(new Error('Supabase indisponível'))

    render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>,
    )

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Supabase indisponível',
    )
  })
})

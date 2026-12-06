import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  buscarCatalogoPadaria,
  type PadariaCatalogo,
} from '../lib/padarias'
import { PadariaPage } from './PadariaPage'

vi.mock('../lib/padarias', () => ({
  buscarCatalogoPadaria: vi.fn(),
  categorias: {
    salgado: 'Salgados',
    doce: 'Doces',
    bolo: 'Bolos',
    bebida: 'Bebidas',
  },
}))

const mockBuscarCatalogo = vi.mocked(buscarCatalogoPadaria)

const catalogo: PadariaCatalogo = {
  padaria: {
    id: 'bakery-1',
    nome: 'Pão da Vila',
    slug: 'pao-da-vila',
    whatsapp: null,
  },
  produtos: [
    {
      id: 'product-1',
      padaria_id: 'bakery-1',
      nome: 'Coxinha',
      categoria: 'salgado',
      rendimento: 1,
      passo: 50,
      preco: 75,
      ativo: true,
    },
  ],
  regras: [
    {
      id: 'rule-1',
      padaria_id: 'bakery-1',
      tipo_evento: 'Aniversário',
      categoria: 'salgado',
      fator_adulto_sem_refeicao: 12,
      fator_adulto_com_refeicao: 6,
    },
  ],
}

describe('PadariaPage', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('shows active products and consumption rules for the bakery slug', async () => {
    mockBuscarCatalogo.mockResolvedValue(catalogo)

    render(
      <MemoryRouter initialEntries={['/pao-da-vila']}>
        <Routes>
          <Route path="/:slug" element={<PadariaPage />} />
        </Routes>
      </MemoryRouter>,
    )

    expect(await screen.findByRole('heading', { name: 'Pão da Vila' })).toBeTruthy()
    expect(screen.getByText('Coxinha')).toBeTruthy()
    expect(screen.getByText(/Aniversário · Salgados/)).toBeTruthy()
    expect(mockBuscarCatalogo).toHaveBeenCalledWith('pao-da-vila')
  })
})

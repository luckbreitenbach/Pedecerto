import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  buscarCatalogoPadaria,
  type PadariaCatalogo,
} from '../lib/padarias'
import { PadariaPage } from './PadariaPage'

vi.mock('../lib/padarias', () => ({
  buscarCatalogoPadaria: vi.fn(),
}))

const mockBuscarCatalogo = vi.mocked(buscarCatalogoPadaria)
afterEach(cleanup)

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
    {
      id: 'rule-2',
      padaria_id: 'bakery-1',
      tipo_evento: 'Aniversário',
      categoria: 'doce',
      fator_adulto_sem_refeicao: 5,
      fator_adulto_com_refeicao: 3,
    },
    {
      id: 'rule-3',
      padaria_id: 'bakery-1',
      tipo_evento: 'Casamento',
      categoria: 'bolo',
      fator_adulto_sem_refeicao: 1,
      fator_adulto_com_refeicao: 1,
    },
  ],
}

function renderPadariaPage() {
  return render(
    <MemoryRouter initialEntries={['/pao-da-vila']}>
      <Routes>
        <Route path="/:slug" element={<PadariaPage />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('PadariaPage', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('loads the bakery catalog and lists each event type once', async () => {
    mockBuscarCatalogo.mockResolvedValue(catalogo)
    renderPadariaPage()

    expect(await screen.findByRole('heading', { name: 'Pão da Vila' })).toBeTruthy()
    expect(await screen.findByLabelText('Tipo de evento')).toBeTruthy()
    expect(screen.getAllByRole('option', { name: 'Aniversário' })).toHaveLength(1)
    expect(screen.getByRole('option', { name: 'Casamento' })).toBeTruthy()
    expect(mockBuscarCatalogo).toHaveBeenCalledWith('pao-da-vila')
  })

  it('shows loading and a friendly message when the bakery does not exist', async () => {
    let resolver: ((value: PadariaCatalogo | null) => void) | undefined
    mockBuscarCatalogo.mockReturnValue(
      new Promise((resolve) => {
        resolver = resolve
      }),
    )
    renderPadariaPage()
    expect(screen.getByRole('status').textContent).toContain('Carregando')
    resolver?.(null)
    expect(await screen.findByText('Padaria não encontrada')).toBeTruthy()
    expect(screen.getByText('Confira o link e tente novamente.')).toBeTruthy()
  })

  it('shows a friendly message when catalog loading fails', async () => {
    mockBuscarCatalogo.mockRejectedValue(new Error('Erro de conexão'))
    renderPadariaPage()
    expect(
      await screen.findByRole('heading', {
        name: 'Não foi possível carregar esta padaria.',
      }),
    ).toBeTruthy()
    expect(screen.getByText('Erro de conexão')).toBeTruthy()
  })

  it('shows validation errors and blocks progression until each step is valid', async () => {
    mockBuscarCatalogo.mockResolvedValue(catalogo)
    renderPadariaPage()

    await screen.findByRole('heading', { name: 'Pão da Vila' })
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))
    expect(screen.getByText('Selecione o tipo de evento.')).toBeTruthy()
    expect(
      screen.getByText('Informe uma duração entre 1 e 12 horas.'),
    ).toBeTruthy()

    fireEvent.change(screen.getByLabelText('Tipo de evento'), {
      target: { value: 'Aniversário' },
    })
    fireEvent.change(screen.getByLabelText('Duração em horas'), {
      target: { value: '3' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))

    fireEvent.change(screen.getByLabelText('Número de adultos'), {
      target: { value: '0' },
    })
    fireEvent.change(screen.getByLabelText('Número de crianças'), {
      target: { value: '0' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))
    expect(
      screen.getByText('Informe pelo menos 1 convidado entre adultos e crianças.'),
    ).toBeTruthy()

    fireEvent.change(screen.getByLabelText('Número de adultos'), {
      target: { value: '2' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))
    expect(screen.getByRole('button', { name: 'Calcular' })).toBeTruthy()
  })

  it('validates duration bounds and accepts only integer non-negative guest counts', async () => {
    mockBuscarCatalogo.mockResolvedValue(catalogo)
    renderPadariaPage()

    await screen.findByRole('heading', { name: 'Pão da Vila' })
    fireEvent.change(screen.getByLabelText('Tipo de evento'), {
      target: { value: 'Aniversário' },
    })
    fireEvent.change(screen.getByLabelText('Duração em horas'), {
      target: { value: '13' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))
    expect(
      screen.getByText('Informe uma duração entre 1 e 12 horas.'),
    ).toBeTruthy()

    fireEvent.change(screen.getByLabelText('Duração em horas'), {
      target: { value: '12' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))
    fireEvent.change(screen.getByLabelText('Número de adultos'), {
      target: { value: '-1' },
    })
    fireEvent.change(screen.getByLabelText('Número de crianças'), {
      target: { value: '1.5' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))

    await waitFor(() => {
      expect(
        screen.getAllByText('Informe um número inteiro maior ou igual a zero.'),
      ).toHaveLength(2)
    })
  })

  it('keeps the third step limited to the calculate action without showing a result', async () => {
    mockBuscarCatalogo.mockResolvedValue(catalogo)
    renderPadariaPage()

    await screen.findByRole('heading', { name: 'Pão da Vila' })
    fireEvent.change(screen.getByLabelText('Tipo de evento'), {
      target: { value: 'Aniversário' },
    })
    fireEvent.change(screen.getByLabelText('Duração em horas'), {
      target: { value: '3' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))
    fireEvent.change(screen.getByLabelText('Número de adultos'), {
      target: { value: '2' },
    })
    fireEvent.change(screen.getByLabelText('Número de crianças'), {
      target: { value: '0' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))

    fireEvent.click(screen.getByRole('button', { name: 'Calcular' }))
    expect(screen.getByRole('button', { name: 'Voltar' })).toBeTruthy()
    expect(screen.queryByText('Resultado')).toBeNull()
  })
})

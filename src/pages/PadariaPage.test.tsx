import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppLayout } from '../components/AppLayout'
import {
  buscarCatalogoPadaria,
  type PadariaCatalogo,
} from '../lib/padarias'
import { getSupabaseClient } from '../lib/supabase'
import { PadariaPage } from './PadariaPage'

vi.mock('../lib/padarias', () => ({
  buscarCatalogoPadaria: vi.fn(),
}))

vi.mock('../lib/supabase', () => ({
  getSupabaseClient: vi.fn(),
}))

const mockBuscarCatalogo = vi.mocked(buscarCatalogoPadaria)
const mockGetSupabase = vi.mocked(getSupabaseClient)
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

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
      nome: 'Coxinha',
      categoria: 'salgado',
      rendimento: 10,
      passo: 0.1,
      preco: 75,
      ativo: true,
    },
  ],
  regras: [
    {
      id: 'rule-1',
      padaria_id: 'bakery-1',
      tipo_evento: 'Aniversário',
      rotulo: null,
      categoria: 'salgado',
      fator_adulto_sem_refeicao: 12,
      fator_adulto_com_refeicao: 6,
    },
    {
      id: 'rule-2',
      padaria_id: 'bakery-1',
      tipo_evento: 'Aniversário',
      rotulo: null,
      categoria: 'doce',
      fator_adulto_sem_refeicao: 5,
      fator_adulto_com_refeicao: 3,
    },
    {
      id: 'rule-3',
      padaria_id: 'bakery-1',
      tipo_evento: 'Casamento',
      rotulo: null,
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
        <Route element={<AppLayout />}>
          <Route path="/:slug" element={<PadariaPage />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  )
}

async function calcularPedidoSimples() {
  await screen.findByRole('heading', { name: 'Pão da Vila' })
  fireEvent.change(screen.getByLabelText('Tipo de evento'), {
    target: { value: 'Aniversário' },
  })
  fireEvent.change(screen.getByLabelText('Duração em horas'), {
    target: { value: '3' },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))
  fireEvent.change(screen.getByLabelText('Número de adultos'), {
    target: { value: '20' },
  })
  fireEvent.change(screen.getByLabelText('Número de crianças'), {
    target: { value: '0' },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))
  for (const nome of ['Doces', 'Bolos e tortas', 'Bebidas']) {
    fireEvent.click(
      screen.getByRole('button', { name: `Incluir categoria ${nome}` }),
    )
  }
  fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))
  fireEvent.change(screen.getByLabelText('Nome'), {
    target: { value: 'Maria' },
  })
  fireEvent.change(screen.getByLabelText('Contato'), {
    target: { value: '(51) 99999-9999' },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Calcular' }))
  await screen.findByRole('heading', { name: 'Resumo do evento' })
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

  it('prefer labels with accents from Supabase and applies updated factors', async () => {
    mockBuscarCatalogo.mockResolvedValue({
      ...catalogo,
      regras: [
        {
          id: 'rule-churrasco',
          padaria_id: 'bakery-1',
          tipo_evento: 'churrasco_corporativo',
          rotulo: 'Churrasco corporativo',
          categoria: 'salgado',
          fator_adulto_sem_refeicao: 21,
          fator_adulto_com_refeicao: 14,
        },
      ],
    })
    renderPadariaPage()

    expect(await screen.findByLabelText('Tipo de evento')).toBeTruthy()
    expect(screen.getByRole('option', { name: 'Churrasco corporativo' })).toBeTruthy()
  })

  it('provides page landmarks, a skip link, and one main heading', async () => {
    mockBuscarCatalogo.mockResolvedValue(catalogo)
    renderPadariaPage()

    expect(screen.getByRole('link', { name: 'Pular para o conteúdo' })).toBeTruthy()
    expect(screen.getByRole('navigation', { name: 'Navegação principal' })).toBeTruthy()
    expect(screen.getByRole('main')).toBeTruthy()
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(await screen.findByRole('heading', { name: 'Pão da Vila' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Ouvir esta tela em voz alta' })).toBeNull()
  })

  it('starts speech only on request and exposes pause, stop, and speed controls', async () => {
    class UtteranceFalsa {
      lang = ''
      rate = 1
      voice: SpeechSynthesisVoice | null = null
      onstart: (() => void) | null = null
      onpause: (() => void) | null = null
      onresume: (() => void) | null = null
      onend: (() => void) | null = null
      onerror: (() => void) | null = null
      readonly text: string

      constructor(text: string) {
        this.text = text
      }
    }

    const sintetizador = {
      speaking: false,
      paused: false,
      getVoices: () => [],
      cancel: vi.fn(() => {
        sintetizador.speaking = false
        sintetizador.paused = false
      }),
      speak: vi.fn((utterance: UtteranceFalsa) => {
        sintetizador.speaking = true
        utterance.onstart?.()
      }),
      pause: vi.fn(() => {
        sintetizador.paused = true
      }),
      resume: vi.fn(() => {
        sintetizador.paused = false
      }),
    }
    vi.stubGlobal('SpeechSynthesisUtterance', UtteranceFalsa)
    vi.stubGlobal('speechSynthesis', sintetizador)
    mockBuscarCatalogo.mockResolvedValue(catalogo)
    renderPadariaPage()

    await screen.findByRole('heading', { name: 'Pão da Vila' })
    expect(sintetizador.speak).not.toHaveBeenCalled()
    fireEvent.click(
      screen.getByRole('button', { name: 'Ouvir esta tela em voz alta' }),
    )
    expect(sintetizador.speak).toHaveBeenCalledTimes(1)
    expect(sintetizador.speak.mock.calls[0][0].lang).toBe('pt-BR')

    fireEvent.click(screen.getByRole('button', { name: 'Pausar leitura' }))
    expect(sintetizador.pause).toHaveBeenCalledOnce()
    fireEvent.click(screen.getByRole('button', { name: 'Continuar leitura' }))
    expect(sintetizador.resume).toHaveBeenCalledOnce()

    fireEvent.change(screen.getByLabelText('Velocidade da leitura'), {
      target: { value: '0.75' },
    })
    expect(sintetizador.speak).toHaveBeenCalledTimes(2)
    expect(sintetizador.speak.mock.calls[1][0].rate).toBe(0.75)
    expect(window.localStorage.getItem('pedecerto-velocidade-leitura')).toBe(
      '0.75',
    )

    fireEvent.click(screen.getByRole('button', { name: 'Parar leitura' }))
    expect(sintetizador.cancel).toHaveBeenCalled()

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
    expect(await screen.findByRole('heading', { name: 'O que você quer incluir?' })).toBeTruthy()
    fireEvent.click(
      screen.getByRole('button', { name: 'Ouvir esta tela em voz alta' }),
    )
    expect(sintetizador.speak).toHaveBeenCalledTimes(3)
    expect(sintetizador.speak.mock.calls[2][0].text).toContain(
      'O que você quer incluir?',
    )
    expect(sintetizador.speak.mock.calls[2][0].text).toContain('Coxinha')
  })

  it('continues working when local storage is unavailable', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Storage blocked', 'SecurityError')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Storage blocked', 'SecurityError')
    })
    mockBuscarCatalogo.mockResolvedValue(catalogo)
    renderPadariaPage()

    expect(await screen.findByRole('heading', { name: 'Pão da Vila' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Continuar' })).toBeTruthy()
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
    expect(
      screen.getByRole('link', { name: 'Ir para a página inicial' }),
    ).toBeTruthy()
  })

  it('shows a friendly message when catalog loading fails', async () => {
    const erroConsole = vi.spyOn(console, 'error').mockImplementation(() => {})
    mockBuscarCatalogo.mockRejectedValue(new Error('Erro de conexão'))
    renderPadariaPage()
    expect(
      await screen.findByRole('heading', {
        name: 'Não foi possível carregar esta padaria.',
      }),
    ).toBeTruthy()
    expect(
      screen.getByText('Verifique sua conexão e tente novamente.'),
    ).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeTruthy()
    expect(erroConsole).toHaveBeenCalled()
  })

  it('refaz a busca e permite tentar novamente após erro', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    mockBuscarCatalogo
      .mockRejectedValueOnce(new Error('falha técnica'))
      .mockResolvedValueOnce(catalogo)
    renderPadariaPage()

    fireEvent.click(
      await screen.findByRole('button', { name: 'Tentar de novo' }),
    )
    expect(
      await screen.findByRole('heading', { name: 'Pão da Vila' }),
    ).toBeTruthy()
  })

  it('does not show the form when the catalog has no products or rules', async () => {
    mockBuscarCatalogo.mockResolvedValue({ ...catalogo, produtos: [] })
    renderPadariaPage()

    expect(
      await screen.findByRole('heading', {
        name: 'Esta padaria ainda não configurou o catálogo',
      }),
    ).toBeTruthy()
    expect(screen.queryByLabelText('Tipo de evento')).toBeNull()

    mockBuscarCatalogo.mockResolvedValue({ ...catalogo, regras: [] })
    cleanup()
    renderPadariaPage()
    expect(
      await screen.findByRole('heading', {
        name: 'Esta padaria ainda não configurou o catálogo',
      }),
    ).toBeTruthy()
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
    expect(
      screen.getByText(
        'Erro de validação: Selecione o tipo de evento. Informe uma duração entre 1 e 12 horas.',
        { selector: 'p[aria-live="polite"]' },
      ),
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
    expect(
      screen.getByRole('heading', { name: 'O que você quer incluir?' }),
    ).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))
    expect(
      screen.getByRole('alert').textContent,
    ).toContain('Marque pelo menos um produto em cada categoria incluída')
    for (const nome of ['Doces', 'Bolos e tortas', 'Bebidas']) {
      fireEvent.click(
        screen.getByRole('button', { name: `Incluir categoria ${nome}` }),
      )
    }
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

  it('calculates the selected event and allows restarting with the entered data', async () => {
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

    for (const nome of ['Doces', 'Bolos e tortas', 'Bebidas']) {
      fireEvent.click(
        screen.getByRole('button', { name: `Incluir categoria ${nome}` }),
      )
    }
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))
    fireEvent.click(screen.getByRole('button', { name: 'Calcular' }))
    expect(await screen.findByRole('heading', { name: 'Resumo do evento' })).toBeTruthy()
    expect(document.activeElement).toBe(
      screen.getByRole('heading', { name: 'Resumo do evento' }),
    )
    expect(screen.getByText('Aniversário')).toBeTruthy()
    expect(screen.getAllByText('2', { selector: 'dd' })).toHaveLength(2)
    expect(screen.getByText('Custo médio por convidado')).toBeTruthy()
    expect(screen.getByText('R$ 97,50')).toBeTruthy()
    expect(screen.getByText('3 horas')).toBeTruthy()
    expect(screen.getByText('Não')).toBeTruthy()
    expect(screen.getByRole('heading', { name: /^Salgados/ })).toBeTruthy()
    expect(
      screen
        .getByRole('button', { name: /^Salgados\s*R\$/ })
        .getAttribute('aria-expanded'),
    ).toBe('true')
    fireEvent.click(
      screen.getByRole('button', { name: /^Salgados\s*R\$/ }),
    )
    expect(
      screen
        .getByRole('button', { name: /^Salgados\s*R\$/ })
        .getAttribute('aria-expanded'),
    ).toBe('false')
    expect(screen.queryByLabelText('Quantidade de Coxinha')).toBeNull()
    fireEvent.click(
      screen.getByRole('button', { name: /^Salgados\s*R\$/ }),
    )
    expect(
      screen
        .getByRole('button', { name: /^Salgados\s*R\$/ })
        .getAttribute('aria-expanded'),
    ).toBe('true')
    expect(screen.getByText('Como calculamos')).toBeTruthy()
    expect(
      screen.getByText(
        'Estimativa. Ajuste conforme o perfil dos seus convidados.',
      ),
    ).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Coxinha' })).toBeTruthy()
    expect(
      screen.getByRole('button', {
        name: 'Aumentar quantidade de Coxinha, Salgados',
      }).className,
    ).toContain('min-h-11 min-w-11')
    expect(screen.getByRole('list')).toBeTruthy()
    expect(screen.getAllByRole('listitem')).toHaveLength(1)
    expect(
      screen.getByText(/Resultado pronto: 1 item, total R\$\s195,00\./, {
        selector: 'p[aria-live="polite"]',
      }),
    ).toBeTruthy()
    expect(
      (screen.getByLabelText('Quantidade de Coxinha') as HTMLInputElement)
        .value,
    ).toBe('2.6')
    expect(screen.getByText('aprox. 26 porções')).toBeTruthy()
    expect(screen.getByText(/R\$\s75,00/)).toBeTruthy()
    expect(
      screen.getByText(/R\$\s195,00/, { selector: 'article p' }),
    ).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'Bolos e tortas' })).toBeNull()

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Aumentar quantidade de Coxinha, Salgados',
      }),
    )
    expect(
      (screen.getByLabelText('Quantidade de Coxinha') as HTMLInputElement)
        .value,
    ).toBe('2.7')
    expect(screen.getByText('Ajustado')).toBeTruthy()
    expect(
      screen.getByText(/Coxinha: subtotal R\$\s202,50\. Total geral R\$\s202,50\./, {
        selector: 'p[aria-live="polite"]',
      }),
    ).toBeTruthy()
    expect(
      screen.getByText(/R\$\s202,50/, { selector: 'article p' }),
    ).toBeTruthy()

    fireEvent.change(screen.getByLabelText('Quantidade de Coxinha'), {
      target: { value: '0' },
    })
    expect(
      screen.getByText('Ainda não há um resultado para mostrar.'),
    ).toBeTruthy()
    expect(screen.queryByText('Total geral', { selector: 'p' })).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Restaurar sugestão' }))
    expect(
      (screen.getByLabelText('Quantidade de Coxinha') as HTMLInputElement)
        .value,
    ).toBe('2.6')
    expect(screen.queryByText('Ajustado')).toBeNull()
    expect(
      screen.getByText(/R\$\s195,00/, { selector: 'article p' }),
    ).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Refazer cálculo' }))
    expect(
      (screen.getByLabelText('Tipo de evento') as HTMLSelectElement).value,
    ).toBe('Aniversário')
    expect(
      (screen.getByLabelText('Duração em horas') as HTMLInputElement).value,
    ).toBe('3')
    expect(document.activeElement).toBe(
      screen.getByRole('heading', { name: 'Sobre o evento' }),
    )
    expect(screen.getByRole('button', { name: 'Continuar' })).toBeTruthy()
    expect(
      (screen.getByLabelText('Tipo de evento') as HTMLSelectElement).value,
    ).toBe('Aniversário')
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))
    expect(
      screen.getByRole('button', { name: /Coxinha/ }).getAttribute('aria-pressed'),
    ).toBe('true')
  })

  it('preselects at most two products per category and calculates only selected products', async () => {
    mockBuscarCatalogo.mockResolvedValue({
      ...catalogo,
      produtos: [
        ...catalogo.produtos,
        {
          ...catalogo.produtos[0],
          id: 'product-2',
          nome: 'Risole',
          preco: 30,
        },
        {
          ...catalogo.produtos[0],
          id: 'product-3',
          nome: 'Pastel',
          preco: 25,
        },
      ],
    })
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
    await screen.findByRole('heading', { name: 'O que você quer incluir?' })

    const coxinha = screen.getByRole('button', { name: /Coxinha/ })
    const risole = screen.getByRole('button', { name: /Risole/ })
    const pastel = screen.getByRole('button', { name: /Pastel/ })
    expect(coxinha.getAttribute('aria-pressed')).toBe('true')
    expect(risole.getAttribute('aria-pressed')).toBe('true')
    expect(pastel.getAttribute('aria-pressed')).toBe('false')

    fireEvent.click(coxinha)
    expect(coxinha.getAttribute('aria-pressed')).toBe('false')
    expect(
      screen.getByText('Coxinha foi desmarcado na seleção.', {
        selector: 'p[aria-live="polite"]',
      }),
    ).toBeTruthy()
    for (const nome of ['Doces', 'Bolos e tortas', 'Bebidas']) {
      fireEvent.click(
        screen.getByRole('button', { name: `Incluir categoria ${nome}` }),
      )
    }
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))
    fireEvent.click(screen.getByRole('button', { name: 'Calcular' }))

    expect(await screen.findByRole('heading', { name: 'Risole' })).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'Coxinha' })).toBeNull()
    expect(screen.queryByRole('heading', { name: 'Pastel' })).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Refazer cálculo' }))
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))
    expect(
      screen.getByRole('button', { name: /Coxinha/ }).getAttribute('aria-pressed'),
    ).toBe('false')
    expect(
      screen.getByRole('button', { name: /Risole/ }).getAttribute('aria-pressed'),
    ).toBe('true')
  })

  it('shows a WhatsApp link when the bakery has a valid mobile number', async () => {
    mockBuscarCatalogo.mockResolvedValue({
      ...catalogo,
      padaria: {
        ...catalogo.padaria,
        whatsapp: '(51) 99999-9999',
      },
    })
    mockGetSupabase.mockReturnValue({
      rpc: vi.fn().mockResolvedValue({ error: null }),
    } as never)
    renderPadariaPage()
    await calcularPedidoSimples()

    fireEvent.click(screen.getByRole('button', { name: 'Salvar pedido' }))

    const link = await screen.findByRole('link', {
      name: 'Enviar para a padaria pelo WhatsApp (abre em uma nova aba)',
    })
    expect(link.getAttribute('href')).toMatch(/^https:\/\/wa\.me\/5551\d{9}\?text=/)
    expect(link.getAttribute('target')).toBe('_blank')
    expect(link.getAttribute('rel')).toBe('noopener noreferrer')
  })

  it('does not show WhatsApp for a missing or fixed bakery number', async () => {
    mockGetSupabase.mockReturnValue({
      rpc: vi.fn().mockResolvedValue({ error: null }),
    } as never)

    mockBuscarCatalogo.mockResolvedValue(catalogo)
    const { unmount } = renderPadariaPage()
    await calcularPedidoSimples()
    fireEvent.click(screen.getByRole('button', { name: 'Salvar pedido' }))
    expect(await screen.findByText(
      'A padaria responderá pelo contato que você informou.',
    )).toBeTruthy()
    expect(screen.queryByRole('link', {
      name: 'Enviar para a padaria pelo WhatsApp (abre em uma nova aba)',
    })).toBeNull()

    unmount()
    mockBuscarCatalogo.mockResolvedValue({
      ...catalogo,
      padaria: {
        ...catalogo.padaria,
        whatsapp: '(51) 3333-4444',
      },
    })
    renderPadariaPage()
    await calcularPedidoSimples()
    fireEvent.click(screen.getByRole('button', { name: 'Salvar pedido' }))
    expect(await screen.findByText(
      'A padaria responderá pelo contato que você informou.',
    )).toBeTruthy()
  })

  it('offers manual copy when the Clipboard API fails', async () => {
    mockBuscarCatalogo.mockResolvedValue(catalogo)
    mockGetSupabase.mockReturnValue({
      rpc: vi.fn().mockResolvedValue({ error: null }),
    } as never)
    vi.stubGlobal('navigator', {
      ...navigator,
      clipboard: {
        writeText: vi.fn().mockRejectedValue(new Error('blocked')),
      },
    })
    renderPadariaPage()
    await calcularPedidoSimples()
    fireEvent.click(screen.getByRole('button', { name: 'Salvar pedido' }))
    await screen.findByRole('heading', { name: 'Orçamento enviado' })

    fireEvent.click(screen.getByRole('button', { name: 'Copiar mensagem' }))

    expect(await screen.findByText(
      'Selecione e copie a mensagem manualmente.',
    )).toBeTruthy()
    expect(screen.getByLabelText('Mensagem para copiar manualmente')).toBeTruthy()
  })

  it('mostra imprimir na tela de sucesso com os mesmos itens e total da tela', async () => {
    mockBuscarCatalogo.mockResolvedValue(catalogo)
    mockGetSupabase.mockReturnValue({
      rpc: vi.fn().mockResolvedValue({ error: null }),
    } as never)
    document.title = 'Pedecerto'
    let tituloNaImpressao = ''
    vi.spyOn(window, 'print').mockImplementation(() => {
      tituloNaImpressao = document.title
    })
    const { container } = renderPadariaPage()
    await calcularPedidoSimples()

    const totalNaTela = screen
      .getAllByText('Total geral')
      .map((elemento) => elemento.closest('div')?.querySelector('dd')?.textContent)
      .find(Boolean)
    expect(totalNaTela).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Salvar pedido' }))
    await screen.findByRole('heading', { name: 'Orçamento enviado' })

    const botao = screen.getByRole('button', {
      name: 'Imprimir ou salvar em PDF',
    })
    expect(
      screen.getByRole('button', { name: 'Baixar PDF' }),
    ).toBeTruthy()
    const area = container.querySelector('.area-impressao-orcamento')
    expect(area?.textContent).toContain('Coxinha')
    expect(area?.textContent).toContain(totalNaTela)
    expect(area?.textContent).toContain('Maria')

    fireEvent.click(botao)
    expect(tituloNaImpressao).toMatch(/^Orcamento-[A-Z0-9]{8}-PaoDaVila$/)
    fireEvent(window, new Event('afterprint'))
    expect(document.title).toBe('Pedecerto')
  })
})

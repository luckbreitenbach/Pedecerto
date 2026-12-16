import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { gerarArquivoPdfOrcamento } from '../lib/gerarPdfOrcamento'
import { montarModeloOrcamento } from '../lib/modeloOrcamento'
import { BotaoBaixarPdfOrcamento } from './BotaoBaixarPdfOrcamento'

vi.mock('../lib/gerarPdfOrcamento', () => ({
  gerarArquivoPdfOrcamento: vi.fn(),
}))

const mockGerar = vi.mocked(gerarArquivoPdfOrcamento)

const modelo = montarModeloOrcamento({
  id: 'ab12cd34-5678-4abc-8def-123456789abc',
  padaria: { nome: 'Pão da Vila', whatsapp: '(51) 99999-9999' },
  emitidoEm: '2026-12-16T18:00:00-03:00',
  evento: {
    tipoEvento: 'aniversario',
    adultos: 20,
    criancas: 0,
    duracaoHoras: 3,
    comRefeicao: false,
  },
  itens: [
    {
      nome: 'Coxinha',
      categoria: 'salgado',
      quantidade: 2.4,
      valorUnitario: 75,
    },
  ],
  cliente: { nome: 'Maria', contato: '(51) 99999-9999' },
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  vi.restoreAllMocks()
})

describe('BotaoBaixarPdfOrcamento', () => {
  it('gera o PDF ao clicar e baixa com o nome do orçamento', async () => {
    mockGerar.mockResolvedValue({
      nomeArquivo: 'Orcamento-AB12CD34-PaoDaVila.pdf',
      blob: new Blob(['%PDF'], { type: 'application/pdf' }),
    })
    const criarUrl = vi
      .spyOn(URL, 'createObjectURL')
      .mockReturnValue('blob:orcamento')
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    let nomeBaixado = ''
    const cliqueOriginal = HTMLAnchorElement.prototype.click
    HTMLAnchorElement.prototype.click = function clique(this: HTMLAnchorElement) {
      nomeBaixado = this.download
    }

    try {
      render(<BotaoBaixarPdfOrcamento modelo={modelo} />)
      fireEvent.click(screen.getByRole('button', { name: 'Baixar PDF' }))

      await waitFor(() => {
        expect(
          screen.getByText(/PDF do orçamento gerado/),
        ).toBeTruthy()
      })
      expect(mockGerar).toHaveBeenCalledWith(modelo)
      expect(criarUrl).toHaveBeenCalled()
      expect(nomeBaixado).toBe('Orcamento-AB12CD34-PaoDaVila.pdf')
      expect(
        screen.getByRole('button', { name: 'Baixar PDF' }),
      ).toBeTruthy()
    } finally {
      HTMLAnchorElement.prototype.click = cliqueOriginal
    }
  })

  it('mostra mensagem amigável se a geração falhar', async () => {
    mockGerar.mockRejectedValue(new Error('falha simulada'))
    render(<BotaoBaixarPdfOrcamento modelo={modelo} />)

    fireEvent.click(screen.getByRole('button', { name: 'Baixar PDF' }))

    await waitFor(() => {
      expect(
        screen.getAllByText(/Não foi possível gerar o PDF/).length,
      ).toBeGreaterThan(0)
    })
    expect(
      screen.getByRole('button', { name: 'Baixar PDF' }),
    ).toBeTruthy()
  })

  it('não gera duas vezes com duplo clique', async () => {
    let resolver: (valor: {
      nomeArquivo: string
      blob: Blob
    }) => void = () => {}
    mockGerar.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolver = resolve
        }),
    )
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:orcamento')
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    const cliqueOriginal = HTMLAnchorElement.prototype.click
    HTMLAnchorElement.prototype.click = () => {}

    try {
      render(<BotaoBaixarPdfOrcamento modelo={modelo} />)
      const botao = screen.getByRole('button', { name: 'Baixar PDF' })
      fireEvent.click(botao)
      fireEvent.click(botao)
      await waitFor(() => {
        expect(mockGerar).toHaveBeenCalledTimes(1)
      })
      expect(screen.getByText('Gerando o PDF do orçamento')).toBeTruthy()

      resolver({
        nomeArquivo: 'Orcamento-AB12CD34-PaoDaVila.pdf',
        blob: new Blob(['%PDF'], { type: 'application/pdf' }),
      })
      await waitFor(() => {
        expect(screen.getByText(/PDF do orçamento gerado/)).toBeTruthy()
      })
    } finally {
      HTMLAnchorElement.prototype.click = cliqueOriginal
    }
  })
})

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { montarModeloOrcamento } from '../lib/modeloOrcamento'
import { BotaoImprimirOrcamento } from './BotaoImprimirOrcamento'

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
  vi.restoreAllMocks()
  document.title = ''
})

describe('BotaoImprimirOrcamento', () => {
  it('mostra o botão e o documento na área só de impressão', () => {
    const { container } = render(<BotaoImprimirOrcamento modelo={modelo} />)

    expect(
      screen.getByRole('button', { name: 'Imprimir ou salvar em PDF' }),
    ).toBeTruthy()
    const area = container.querySelector('.area-impressao-orcamento')
    expect(area).toBeTruthy()
    expect(area?.textContent).toContain('Coxinha')
    expect(area?.textContent).toMatch(/R\$\s180,00/)
    expect(area?.textContent).toContain('AB12CD34')
  })

  it('define o título como nome de arquivo e restaura no afterprint', () => {
    document.title = 'Pedecerto'
    let tituloNaImpressao = ''
    vi.spyOn(window, 'print').mockImplementation(() => {
      tituloNaImpressao = document.title
    })
    render(<BotaoImprimirOrcamento modelo={modelo} />)

    fireEvent.click(
      screen.getByRole('button', { name: 'Imprimir ou salvar em PDF' }),
    )

    expect(tituloNaImpressao).toBe('Orcamento-AB12CD34-PaoDaVila')
    expect(
      screen.getByText('Abrindo a janela de impressão', {
        selector: 'p[aria-live="polite"]',
      }),
    ).toBeTruthy()

    fireEvent(window, new Event('afterprint'))
    expect(document.title).toBe('Pedecerto')
  })

  it('restaura o título também quando o usuário cancela (afterprint)', () => {
    document.title = 'Título original'
    vi.spyOn(window, 'print').mockImplementation(() => undefined)
    render(<BotaoImprimirOrcamento modelo={modelo} />)

    fireEvent.click(
      screen.getByRole('button', { name: 'Imprimir ou salvar em PDF' }),
    )
    expect(document.title).toBe('Orcamento-AB12CD34-PaoDaVila')

    // Cancelar a impressão dispara afterprint nos navegadores atuais.
    fireEvent(window, new Event('afterprint'))
    expect(document.title).toBe('Título original')
  })

  it('mostra a mensagem alternativa se a impressão não estiver disponível', () => {
    const printOriginal = window.print
    // @ts-expect-error simulando navegador sem impressão
    window.print = undefined
    try {
      render(<BotaoImprimirOrcamento modelo={modelo} />)
      fireEvent.click(
        screen.getByRole('button', { name: 'Imprimir ou salvar em PDF' }),
      )
      expect(
        screen.getByText(
          'Use o menu do navegador para imprimir ou salvar em PDF',
          { selector: 'p[role="status"]' },
        ),
      ).toBeTruthy()
    } finally {
      window.print = printOriginal
    }
  })

  it('mostra a mensagem alternativa e restaura o título se print falhar', () => {
    document.title = 'Pedecerto'
    vi.spyOn(window, 'print').mockImplementation(() => {
      throw new Error('sem impressão')
    })
    render(<BotaoImprimirOrcamento modelo={modelo} />)

    fireEvent.click(
      screen.getByRole('button', { name: 'Imprimir ou salvar em PDF' }),
    )

    expect(
      screen.getByText(
        'Use o menu do navegador para imprimir ou salvar em PDF',
        { selector: 'p[role="status"]' },
      ),
    ).toBeTruthy()
    expect(document.title).toBe('Pedecerto')
  })
})

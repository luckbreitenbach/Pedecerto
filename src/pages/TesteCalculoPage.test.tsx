import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it } from 'vitest'
import App from '../App'

afterEach(cleanup)

describe('rota de teste do cálculo', () => {
  it('usa dados fictícios e mostra o resultado calculado sem acessar uma padaria real', async () => {
    render(
      <MemoryRouter initialEntries={['/teste']}>
        <App />
      </MemoryRouter>,
    )

    expect(
      await screen.findByRole('heading', { name: 'Padaria Fantasia' }),
    ).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Testar cálculo' }))

    expect(
      screen.getByRole('heading', { name: 'Resultado do cálculo' }),
    ).toBeTruthy()
    expect(screen.getByRole('row', { name: /Coxinha 4 R\$\s*360,00/ })).toBeTruthy()
    expect(screen.getByText(/Total: R\$\s*882,00/)).toBeTruthy()
  })

  it('mostra erro para valores inválidos sem apresentar resultado', async () => {
    render(
      <MemoryRouter initialEntries={['/teste']}>
        <App />
      </MemoryRouter>,
    )

    await screen.findByRole('heading', { name: 'Padaria Fantasia' })
    fireEvent.change(screen.getByLabelText('Número de adultos'), {
      target: { value: '0' },
    })
    fireEvent.change(screen.getByLabelText('Número de crianças'), {
      target: { value: '0' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Testar cálculo' }))

    expect(screen.getByRole('alert').textContent).toContain(
      'pelo menos 1 convidado',
    )
    expect(
      screen.queryByRole('heading', { name: 'Resultado do cálculo' }),
    ).toBeNull()
  })
})

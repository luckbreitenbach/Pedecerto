import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { HomePage } from './HomePage'

describe('HomePage', () => {
  it('shows the project name and description', () => {
    render(<HomePage />)

    expect(screen.getByRole('heading', { name: 'Padaria Calc' })).toBeTruthy()
    expect(
      screen.getByText(
        'Calculadora de quantidades para encomendas de padarias e confeitarias.',
      ),
    ).toBeTruthy()
  })
})

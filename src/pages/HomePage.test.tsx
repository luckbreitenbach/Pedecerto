import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { HomePage } from './HomePage'

describe('HomePage', () => {
  it('shows a simple welcome message', () => {
    render(<HomePage />)

    expect(screen.getByRole('heading', { name: 'Bem-vindo!' })).toBeTruthy()
    expect(screen.getByText(/Acesse o link da sua padaria/)).toBeTruthy()
  })
})

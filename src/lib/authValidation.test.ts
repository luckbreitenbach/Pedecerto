import { describe, expect, it } from 'vitest'
import { validateEmail, validatePassword } from './authValidation'

describe('authValidation', () => {
  it('valida e-mail vazio e com formato inválido', () => {
    expect(validateEmail('')).toBe('Informe o e-mail.')
    expect(validateEmail('sem-arroba')).toBe('Informe um e-mail válido.')
  })

  it('aceita e-mail válido', () => {
    expect(validateEmail('  admin@padaria.com  ')).toBeNull()
  })

  it('valida senha vazia', () => {
    expect(validatePassword('')).toBe('Informe a senha.')
    expect(validatePassword('segredo')).toBeNull()
  })
})

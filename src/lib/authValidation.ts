export function validateEmail(email: string): string | null {
  if (!email.trim()) return 'Informe o e-mail.'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    return 'Informe um e-mail válido.'
  }
  return null
}

export function validatePassword(password: string): string | null {
  if (!password) return 'Informe a senha.'
  return null
}

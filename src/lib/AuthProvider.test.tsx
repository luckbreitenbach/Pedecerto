import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { AuthProvider, useAuth } from './AuthProvider'
import type { getSupabaseClient } from './supabase'

function Consumer() {
  const { user, loading, signIn, signOut } = useAuth()
  return (
    <div>
      <span>{loading ? 'carregando' : 'pronto'}</span>
      <span>{user?.email ?? 'sem usuario'}</span>
      <button onClick={() => void signIn('admin@padaria.com', 'segredo')}>
        entrar
      </button>
      <button onClick={() => void signOut()}>sair</button>
    </div>
  )
}

describe('AuthProvider', () => {
  it('carrega a sessão, responde a mudanças e expõe signIn/signOut', async () => {
    let authListener:
      | ((event: string, session: { user: { email: string } } | null) => void)
      | undefined

    const supabase = {
      auth: {
        getSession: vi.fn().mockResolvedValue({
          data: { session: { user: { email: 'inicial@padaria.com' } } },
        }),
        onAuthStateChange: vi.fn(
          (
            listener: (
              event: string,
              session: { user: { email: string } } | null,
            ) => void,
          ) => {
            authListener = listener
            return {
              data: { subscription: { unsubscribe: vi.fn() } },
            }
          },
        ),
        signInWithPassword: vi.fn().mockResolvedValue({ error: null }),
        signOut: vi.fn().mockResolvedValue({ error: null }),
      },
    } as unknown as ReturnType<typeof getSupabaseClient>

    render(
      <AuthProvider supabaseClient={supabase}>
        <Consumer />
      </AuthProvider>,
    )

    expect(screen.getByText('carregando')).toBeTruthy()
    await waitFor(() => expect(screen.getByText('pronto')).toBeTruthy())
    expect(screen.getByText('inicial@padaria.com')).toBeTruthy()

    authListener?.('SIGNED_OUT', null)
    await waitFor(() => expect(screen.getByText('sem usuario')).toBeTruthy())

    fireEvent.click(screen.getByRole('button', { name: 'entrar' }))
    await waitFor(() =>
      expect(supabase.auth.signInWithPassword).toHaveBeenCalledWith({
        email: 'admin@padaria.com',
        password: 'segredo',
      }),
    )

    fireEvent.click(screen.getByRole('button', { name: 'sair' }))
    await waitFor(() => expect(supabase.auth.signOut).toHaveBeenCalled())
  })
})

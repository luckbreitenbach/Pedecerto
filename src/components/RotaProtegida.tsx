import type { ReactNode } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { AuthProvider } from '../lib/AuthProvider'
import { useAuth } from '../lib/AuthProvider'

export function AdminAuthBoundary({ children }: { children: ReactNode }) {
  return <AuthProvider>{children}</AuthProvider>
}

function RotaProtegidaConteudo() {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#0F172A] text-slate-200">
        <p role="status">Verificando sessão...</p>
      </main>
    )
  }

  if (!user) {
    return (
      <Navigate
        to="/admin/login"
        replace
        state={{ from: `${location.pathname}${location.search}${location.hash}` }}
      />
    )
  }

  return <Outlet />
}

export function RotaProtegida() {
  return (
    <AdminAuthBoundary>
      <RotaProtegidaConteudo />
    </AdminAuthBoundary>
  )
}

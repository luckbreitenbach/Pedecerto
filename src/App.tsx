import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import { AppLayout } from './components/AppLayout'

const AdminLoginPage = lazy(() =>
  import('./pages/AdminLoginPage').then(({ AdminLoginPage }) => ({
    default: AdminLoginPage,
  })),
)
const RotaProtegida = lazy(() =>
  import('./components/RotaProtegida').then(({ RotaProtegida }) => ({
    default: RotaProtegida,
  })),
)
const AdminAuthBoundary = lazy(() =>
  import('./components/RotaProtegida').then(({ AdminAuthBoundary }) => ({
    default: AdminAuthBoundary,
  })),
)

const AdminPage = lazy(() =>
  import('./pages/admin/AdminPage').then(({ AdminPage }) => ({
    default: AdminPage,
  })),
)

const HomePage = lazy(() =>
  import('./pages/HomePage').then(({ HomePage }) => ({
    default: HomePage,
  })),
)
const PadariaPage = lazy(() =>
  import('./pages/PadariaPage').then(({ PadariaPage }) => ({
    default: PadariaPage,
  })),
)
const TesteCalculoPage = lazy(() =>
  import('./pages/TesteCalculoPage').then(({ TesteCalculoPage }) => ({
    default: TesteCalculoPage,
  })),
)

export default function App() {
  return (
    <Routes>
      <Route
        path="/admin/login"
        element={
          <Suspense fallback={<main className="min-h-screen bg-[#0F172A]" />}>
            <AdminAuthBoundary>
              <AdminLoginPage />
            </AdminAuthBoundary>
          </Suspense>
        }
      />
      <Route element={<RotaProtegida />}>
        <Route
          path="/admin/*"
          element={
            <Suspense
              fallback={
                <main className="flex min-h-screen items-center justify-center bg-[#0F172A] text-slate-200">
                  <p role="status" aria-live="polite">Carregando painel administrativo...</p>
                </main>
              }
            >
              <AdminPage />
            </Suspense>
          }
        />
      </Route>
      <Route element={<AppLayout />}>
        <Route index element={<HomePage />} />
        <Route path="/teste" element={<TesteCalculoPage />} />
        <Route path="/:slug" element={<PadariaPage />} />
      </Route>
    </Routes>
  )
}

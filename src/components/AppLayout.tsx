import { Suspense } from 'react'
import { Link, Outlet } from 'react-router-dom'

export function AppLayout() {
  return (
    <div className="min-h-screen bg-[#0F172A] px-4 py-8 text-slate-100 sm:px-6 sm:py-12">
      <a
        href="#main-content"
        className="sr-only fixed left-4 top-4 z-50 rounded-lg bg-[#38BDF8] px-4 py-3 font-semibold text-slate-950 focus:not-sr-only focus:outline focus:outline-2 focus:outline-offset-2 focus:outline-white"
      >
        Pular para o conteúdo
      </a>
      <header className="mx-auto mb-6 max-w-3xl">
        <nav aria-label="Navegação principal">
          <Link
            to="/"
            className="inline-flex min-h-11 items-center rounded-lg font-semibold text-[#38BDF8] hover:underline"
          >
            Início
          </Link>
        </nav>
      </header>
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-3xl">
        <Suspense
          fallback={
            <div role="status" className="text-slate-300">
              <h1 className="text-2xl font-bold">Carregando página</h1>
              <p className="mt-2">Aguarde um instante.</p>
            </div>
          }
        >
          <Outlet />
        </Suspense>
      </main>
    </div>
  )
}

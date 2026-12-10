import { useAuth } from '../lib/AuthProvider'

export function AdminPage() {
  const { signOut } = useAuth()

  return (
    <main className="min-h-screen bg-[#0F172A] px-4 py-8 text-slate-100 sm:px-6 sm:py-12">
      <section className="mx-auto max-w-3xl rounded-2xl border border-slate-700 bg-[#1E293B] p-6 shadow-xl">
        <h1 className="text-3xl font-bold">Painel administrativo</h1>
        <p className="mt-3 text-slate-300">Área protegida da padaria.</p>
        <button
          type="button"
          onClick={() => void signOut()}
          className="mt-6 min-h-12 rounded-lg border border-[#38BDF8] px-5 font-semibold text-[#38BDF8]"
        >
          Sair
        </button>
      </section>
    </main>
  )
}

import { Outlet } from 'react-router-dom'

export function AppLayout() {
  return (
    <main className="min-h-screen bg-[#0F172A] px-4 py-8 text-slate-100 sm:px-6 sm:py-12">
      <div className="mx-auto max-w-3xl">
        <Outlet />
      </div>
    </main>
  )
}

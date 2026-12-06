import { Outlet } from 'react-router-dom'

export function AppLayout() {
  return (
    <main className="min-h-screen bg-amber-50 px-6 py-16 text-stone-900">
      <div className="mx-auto max-w-3xl">
        <Outlet />
      </div>
    </main>
  )
}

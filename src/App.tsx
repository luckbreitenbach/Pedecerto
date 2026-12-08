import { lazy } from 'react'
import { Route, Routes } from 'react-router-dom'
import { AppLayout } from './components/AppLayout'
import { HomePage } from './pages/HomePage'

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
      <Route element={<AppLayout />}>
        <Route index element={<HomePage />} />
        <Route path="/teste" element={<TesteCalculoPage />} />
        <Route path="/:slug" element={<PadariaPage />} />
      </Route>
    </Routes>
  )
}

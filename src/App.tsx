import { Route, Routes } from 'react-router-dom'
import { AppLayout } from './components/AppLayout'
import { HomePage } from './pages/HomePage'
import { PadariaPage } from './pages/PadariaPage'
import { TesteCalculoPage } from './pages/TesteCalculoPage'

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

import { Route, Routes } from 'react-router-dom'
import { AppLayout } from './components/AppLayout'
import { HomePage } from './pages/HomePage'
import { PadariaPage } from './pages/PadariaPage'

export default function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<HomePage />} />
        <Route path=":slug" element={<PadariaPage />} />
      </Route>
    </Routes>
  )
}

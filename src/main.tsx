import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import App from './App.tsx'

// Antecipa DNS/TLS da origem do Supabase (leituras públicas da página
// do cliente) enquanto os chunks iniciais ainda estão carregando.
try {
  const urlSupabase =
    import.meta.env.VITE_SUPABASE_URL ??
    import.meta.env.NEXT_PUBLIC_SUPABASE_URL
  if (urlSupabase) {
    const origem = new URL(urlSupabase).origin
    for (const rel of ['preconnect', 'dns-prefetch']) {
      const link = document.createElement('link')
      link.rel = rel
      link.href = origem
      if (rel === 'preconnect') link.crossOrigin = 'anonymous'
      document.head.appendChild(link)
    }
  }
} catch {
  // Sem URL válida, as leituras tratam o erro como antes.
}

// Na rota do cliente (/:slug), antecipa o catálogo
// em paralelo com a renderização inicial. Admin/home/teste não pagam isso.
{
  const slug = window.location.pathname.replace(/^\/+|\/+$/g, '')
  if (slug && slug !== 'teste' && !slug.startsWith('admin')) {
    void import('./lib/padarias').then(({ prefetchCatalogoPadaria }) => {
      prefetchCatalogoPadaria(decodeURIComponent(slug))
    })
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)

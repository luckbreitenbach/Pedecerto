import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import {
  Link,
  NavLink,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from 'react-router-dom'
import { useAuth } from '../../lib/AuthProvider'
import { usePadariaDoDono, type PadariaDoDono } from './usePadariaDoDono'

const ProdutosPage = lazy(() =>
  import('./ProdutosPage').then(({ ProdutosPage }) => ({ default: ProdutosPage })),
)
const ProdutoFormPage = lazy(() =>
  import('./ProdutoFormPage').then(({ ProdutoFormPage }) => ({ default: ProdutoFormPage })),
)
const RegrasPage = lazy(() =>
  import('./RegrasPage').then(({ RegrasPage }) => ({ default: RegrasPage })),
)
const PedidosPage = lazy(() =>
  import('./PedidosPage').then(({ PedidosPage }) => ({ default: PedidosPage })),
)
const PedidoDetalhePage = lazy(() =>
  import('./PedidoDetalhePage').then(({ PedidoDetalhePage }) => ({ default: PedidoDetalhePage })),
)
const ConfiguracoesPage = lazy(() =>
  import('./ConfiguracoesPage').then(({ ConfiguracoesPage }) => ({ default: ConfiguracoesPage })),
)

const navItems = [
  { to: '/admin', label: 'Início', end: true },
  { to: '/admin/produtos', label: 'Produtos', end: false },
  { to: '/admin/regras', label: 'Regras', end: false },
  { to: '/admin/pedidos', label: 'Pedidos', end: false },
  { to: '/admin/configuracoes', label: 'Configurações', end: false },
] as const

function PageTitle({
  title,
  description,
}: {
  title: string
  description?: string
}) {
  const headingRef = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    headingRef.current?.focus()
  }, [])

  return (
    <header className="mb-6">
      <h1 ref={headingRef} tabIndex={-1} className="text-3xl font-bold tracking-tight">
        {title}
      </h1>
      {description && <p className="mt-2 text-slate-300">{description}</p>}
    </header>
  )
}

function Inicio({ padaria }: { padaria: PadariaDoDono }) {
  const [copyStatus, setCopyStatus] = useState('')
  const publicUrl = `${window.location.origin}/${padaria.slug}`

  async function copiarLink() {
    try {
      await navigator.clipboard.writeText(publicUrl)
      setCopyStatus('Link copiado.')
    } catch {
      setCopyStatus('Não foi possível copiar. Selecione o link manualmente.')
    }
  }

  return (
    <section>
      <PageTitle
        title={`Olá, ${padaria.nome}`}
        description="Gerencie sua padaria pelo painel administrativo."
      />
      <div className="rounded-2xl border border-slate-700 bg-[#1E293B] p-5 sm:p-6">
        <h2 className="text-lg font-bold">Página pública da padaria</h2>
        <p className="mt-2 break-all rounded-lg bg-slate-950 px-3 py-3 text-slate-200">
          {publicUrl}
        </p>
        <button
          type="button"
          onClick={() => void copiarLink()}
          className="mt-4 min-h-12 rounded-lg bg-[#38BDF8] px-5 font-bold text-slate-950"
        >
          Copiar link
        </button>
        <p role="status" aria-live="polite" className="mt-3 min-h-6 text-sm text-slate-300">
          {copyStatus}
        </p>
      </div>
    </section>
  )
}

function PaginaNaoEncontrada() {
  return (
    <section>
      <PageTitle title="Página não encontrada" description="Essa área do painel não existe." />
      <Link
        to="/admin"
        className="inline-flex min-h-12 items-center rounded-lg bg-[#38BDF8] px-5 font-bold text-slate-950"
      >
        Voltar ao início
      </Link>
    </section>
  )
}

export function AdminPage() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [menuAberto, setMenuAberto] = useState(false)
  const mainRef = useRef<HTMLElement>(null)
  const padaria = usePadariaDoDono(user?.id ?? '')

  useEffect(() => {
    setMenuAberto(false)
  }, [location.pathname])

  useEffect(() => {
    mainRef.current?.focus()
  }, [location.pathname])

  async function sair() {
    await signOut().catch(() => undefined)
    navigate('/admin/login', { replace: true })
  }

  if (padaria.status === 'carregando') {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#0F172A] text-slate-200">
        <p role="status" aria-live="polite">Carregando sua padaria...</p>
      </main>
    )
  }

  if (padaria.status === 'erro') {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#0F172A] px-4 text-slate-100">
        <section role="alert" className="w-full max-w-md rounded-2xl border border-slate-700 bg-[#1E293B] p-6">
          <h1 className="text-2xl font-bold">Não foi possível carregar sua padaria</h1>
          <button
            type="button"
            onClick={padaria.tentarNovamente}
            className="mt-5 min-h-12 rounded-lg bg-[#38BDF8] px-5 font-bold text-slate-950"
          >
            Tentar de novo
          </button>
        </section>
      </main>
    )
  }

  if (padaria.status === 'nao-encontrada') {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#0F172A] px-4 text-slate-100">
        <section className="w-full max-w-md rounded-2xl border border-slate-700 bg-[#1E293B] p-6">
          <h1 className="text-2xl font-bold">Conta ainda não vinculada</h1>
          <p className="mt-3 text-slate-300">
            Sua conta ainda não está vinculada a uma padaria. Fale com o suporte.
          </p>
          <button
            type="button"
            onClick={() => void sair()}
            className="mt-5 min-h-12 rounded-lg border border-[#38BDF8] px-5 font-semibold text-[#38BDF8]"
          >
            Sair
          </button>
        </section>
      </main>
    )
  }

  const linkCliente = `/${padaria.padaria.slug}`

  return (
    <div className="min-h-screen bg-[#0F172A] text-slate-100">
      <a
        href="#conteudo-admin"
        className="sr-only fixed left-4 top-4 z-50 rounded-lg bg-[#38BDF8] px-4 py-3 font-semibold text-slate-950 focus:not-sr-only"
      >
        Pular para o conteúdo
      </a>

      <header className="border-b border-slate-700 bg-[#1E293B] px-4 py-4 sm:px-6">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
          <Link to="/admin" className="font-bold text-white">
            {padaria.padaria.nome}
          </Link>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMenuAberto((aberto) => !aberto)}
              aria-expanded={menuAberto}
              aria-controls="navegacao-admin"
              className="min-h-11 rounded-lg border border-slate-600 px-3 font-semibold lg:hidden"
            >
              Menu
            </button>
            <button
              type="button"
              onClick={() => void sair()}
              className="min-h-11 rounded-lg border border-[#38BDF8] px-3 font-semibold text-[#38BDF8]"
            >
              Sair
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-6xl lg:grid-cols-[220px_minmax(0,1fr)]">
        <nav
          id="navegacao-admin"
          aria-label="Navegação administrativa"
          className={`${menuAberto ? 'flex' : 'hidden'} border-b border-slate-700 bg-[#1E293B] p-3 lg:flex lg:min-h-[calc(100vh-73px)] lg:flex-col lg:border-b-0 lg:border-r`}
        >
          <div className="flex w-full gap-2 overflow-x-auto lg:flex-col">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `min-h-11 shrink-0 rounded-lg px-4 py-3 font-semibold ${
                    isActive
                      ? 'bg-[#38BDF8] text-slate-950'
                      : 'text-slate-200 hover:bg-slate-700'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
            <a
              href={linkCliente}
              target="_blank"
              rel="noreferrer"
              className="min-h-11 shrink-0 rounded-lg px-4 py-3 font-semibold text-[#38BDF8] hover:bg-slate-700"
            >
              Ver página do cliente
            </a>
          </div>
        </nav>

        <main
          ref={mainRef}
          id="conteudo-admin"
          tabIndex={-1}
          className="min-w-0 px-4 py-6 sm:px-6 sm:py-8"
        >
          {!padaria.padaria.whatsapp && (
            <p
              role="status"
              aria-live="polite"
              className="mb-5 rounded-xl border border-amber-400/50 bg-amber-400/10 px-4 py-3 font-semibold text-amber-100"
            >
              Cadastre seu WhatsApp para receber pedidos.
            </p>
          )}
          <Routes>
            <Route index element={<Inicio padaria={padaria.padaria} />} />
            <Route
              path="/produtos"
              element={
                <Suspense
                  fallback={
                    <section role="status" aria-live="polite">
                      <PageTitle title="Produtos" />
                      <p className="text-slate-300">Carregando produtos...</p>
                    </section>
                  }
                >
                  <ProdutosPage padariaId={padaria.padaria.id} />
                </Suspense>
              }
            />
            <Route
              path="/produtos/novo"
              element={
                <Suspense fallback={<p role="status" aria-live="polite">Carregando formulário...</p>}>
                  <ProdutoFormPage padariaId={padaria.padaria.id} />
                </Suspense>
              }
            />
            <Route
              path="/produtos/:id"
              element={
                <Suspense fallback={<p role="status" aria-live="polite">Carregando formulário...</p>}>
                  <ProdutoFormPage padariaId={padaria.padaria.id} />
                </Suspense>
              }
            />
            <Route
              path="/regras"
              element={
                <Suspense
                  fallback={
                    <section role="status" aria-live="polite">
                      <PageTitle title="Regras de consumo" />
                      <p className="text-slate-300">Carregando regras...</p>
                    </section>
                  }
                >
                  <RegrasPage padariaId={padaria.padaria.id} />
                </Suspense>
              }
            />
            <Route
              path="/pedidos"
              element={
                <Suspense
                  fallback={
                    <section role="status" aria-live="polite">
                      <PageTitle title="Pedidos" />
                      <p className="text-slate-300">Carregando pedidos...</p>
                    </section>
                  }
                >
                  <PedidosPage
                    padariaId={padaria.padaria.id}
                    slugPadaria={padaria.padaria.slug}
                  />
                </Suspense>
              }
            />
            <Route
              path="/pedidos/:id"
              element={
                <Suspense
                  fallback={
                    <section role="status" aria-live="polite">
                      <PageTitle title="Pedido" />
                      <p className="text-slate-300">Carregando pedido...</p>
                    </section>
                  }
                >
                  <PedidoDetalhePage
                    padariaId={padaria.padaria.id}
                    padariaNome={padaria.padaria.nome}
                    padariaWhatsapp={padaria.padaria.whatsapp}
                  />
                </Suspense>
              }
            />
            <Route
              path="/configuracoes"
              element={
                <Suspense
                  fallback={
                    <section role="status" aria-live="polite">
                      <PageTitle title="Configurações" />
                      <p className="text-slate-300">Carregando configurações...</p>
                    </section>
                  }
                >
                  <ConfiguracoesPage
                    padariaId={padaria.padaria.id}
                    ownerId={user?.id ?? ''}
                    nomeInicial={padaria.padaria.nome}
                    whatsappInicial={padaria.padaria.whatsapp}
                    slug={padaria.padaria.slug}
                    onPadariaAtualizada={() => padaria.tentarNovamente()}
                  />
                </Suspense>
              }
            />
            <Route path="*" element={<PaginaNaoEncontrada />} />
          </Routes>
        </main>
      </div>
    </div>
  )
}

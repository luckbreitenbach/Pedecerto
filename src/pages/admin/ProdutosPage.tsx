import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { formatarMoeda, formatarQuantidade } from '../../lib/formatacao'
import { contarPorCategoria, filtrarProdutos, ordenarProdutos } from '../../lib/produtos'
import type {
  OrdenacaoProduto,
  SituacaoProduto,
} from '../../lib/produtos'
import type { Produto } from '../../lib/produtos'
import { rotulosCategoria } from '../../lib/rotulos'
import type { Categoria } from '../../lib/database.types'
import { getSupabaseClient } from '../../lib/supabase'

type Props = {
  padariaId: string
}

type EstadoProdutos =
  | { status: 'carregando'; produtos: Produto[] }
  | { status: 'carregado'; produtos: Produto[] }
  | { status: 'erro'; produtos: Produto[] }

function useTelaDesktop(): boolean {
  const [desktop, setDesktop] = useState(
    () => typeof window !== 'undefined' && window.innerWidth >= 768,
  )

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') {
      const atualizar = () => setDesktop(window.innerWidth >= 768)
      window.addEventListener('resize', atualizar)
      return () => window.removeEventListener('resize', atualizar)
    }

    const consulta = window.matchMedia('(min-width: 768px)')
    const atualizar = () => setDesktop(consulta.matches)
    atualizar()
    consulta.addEventListener('change', atualizar)
    return () => consulta.removeEventListener('change', atualizar)
  }, [])

  return desktop
}

function PageTitle({ title, description }: { title: string; description?: string }) {
  return (
    <header className="mb-6">
      <h1 tabIndex={-1} className="text-3xl font-bold tracking-tight">{title}</h1>
      {description && <p className="mt-2 text-slate-300">{description}</p>}
    </header>
  )
}

export function ProdutosPage({ padariaId }: Props) {
  const location = useLocation()
  const estadoNavegacao = location.state as
    | { mensagem?: string; destaqueId?: string | null }
    | null
  const [estado, setEstado] = useState<EstadoProdutos>({
    status: 'carregando',
    produtos: [],
  })
  const [busca, setBusca] = useState('')
  const [categoria, setCategoria] = useState<'todas' | Categoria>('todas')
  const [situacao, setSituacao] = useState<SituacaoProduto>('todos')
  const [ordenacao, setOrdenacao] = useState<OrdenacaoProduto>('nome')
  const [pendentes, setPendentes] = useState<Set<string>>(new Set())
  const [erroOperacao, setErroOperacao] = useState('')
  const desktop = useTelaDesktop()

  const carregar = useCallback(async () => {
    setEstado((atual) => ({ status: 'carregando', produtos: atual.produtos }))
    try {
      const { data, error } = await getSupabaseClient()
        .from('produtos')
        .select('*')
        .eq('padaria_id', padariaId)
        .order('nome')

      if (error) {
        console.error(error)
        setEstado({ status: 'erro', produtos: [] })
        return
      }
      setEstado({ status: 'carregado', produtos: data ?? [] })
    } catch (error) {
      console.error(error)
      setEstado({ status: 'erro', produtos: [] })
    }
  }, [padariaId])

  useEffect(() => {
    void carregar()
  }, [carregar])

  async function alternarSituacao(produto: Produto) {
    if (pendentes.has(produto.id)) return
    const anterior = produto.ativo
    const novo = !anterior
    setErroOperacao('')
    setPendentes((atuais) => new Set(atuais).add(produto.id))
    setEstado((atual) => ({
      ...atual,
      produtos: atual.produtos.map((item) =>
        item.id === produto.id ? { ...item, ativo: novo } : item,
      ),
    }))

    try {
      const { error } = await getSupabaseClient()
        .from('produtos')
        .update({ ativo: novo })
        .eq('id', produto.id)
        .eq('padaria_id', padariaId)

      if (error) throw error
    } catch (error) {
      console.error(error)
      setEstado((atual) => ({
        ...atual,
        produtos: atual.produtos.map((item) =>
          item.id === produto.id ? { ...item, ativo: anterior } : item,
        ),
      }))
      setErroOperacao('Não foi possível alterar a situação do produto.')
    } finally {
      setPendentes((atuais) => {
        const proximos = new Set(atuais)
        proximos.delete(produto.id)
        return proximos
      })
    }
  }

  if (estado.status === 'carregando') {
    return (
      <section aria-busy="true" aria-label="Carregando produtos">
        <PageTitle title="Produtos" description="Gerencie os produtos do catálogo." />
        <div className="space-y-3">
          {[1, 2, 3, 4].map((item) => (
            <div key={item} className="h-20 animate-pulse rounded-xl bg-slate-800" />
          ))}
        </div>
      </section>
    )
  }

  if (estado.status === 'erro') {
    return (
      <section role="alert">
        <PageTitle title="Produtos" />
        <div className="rounded-2xl border border-slate-700 bg-[#1E293B] p-6">
          <p className="text-slate-200">Não foi possível carregar os produtos.</p>
          <button
            type="button"
            onClick={() => void carregar()}
            className="mt-5 min-h-12 rounded-lg bg-[#38BDF8] px-5 font-bold text-slate-950"
          >
            Tentar de novo
          </button>
        </div>
      </section>
    )
  }

  const produtos = estado.produtos
  const filtrados = ordenarProdutos(
    filtrarProdutos(produtos, busca, categoria, situacao),
    ordenacao,
  )
  const contagem = contarPorCategoria(produtos)

  function interruptor(produto: Produto) {
    return (
      <button
        type="button"
        role="switch"
        aria-checked={produto.ativo}
        aria-label={`${produto.ativo ? 'Desativar' : 'Ativar'} ${produto.nome}`}
        disabled={pendentes.has(produto.id)}
        onClick={() => void alternarSituacao(produto)}
        className={`relative h-7 w-12 rounded-full border transition-colors ${
          produto.ativo
            ? 'border-[#38BDF8] bg-[#38BDF8]'
            : 'border-slate-500 bg-slate-700'
        } disabled:cursor-wait disabled:opacity-60`}
      >
        <span
          aria-hidden="true"
          className={`absolute top-1 h-5 w-5 rounded-full bg-white transition-transform ${
            produto.ativo ? 'left-1 translate-x-5' : 'left-1'
          }`}
        />
      </button>
    )
  }

  return (
    <section>
      <PageTitle
        title="Produtos"
        description="Gerencie os produtos disponíveis nos orçamentos."
      />

      <div className="mb-5 flex items-center justify-between gap-3">
        {estadoNavegacao?.mensagem ? (
          <p role="status" aria-live="polite" className="rounded-lg border border-emerald-500/50 bg-emerald-950/30 px-3 py-2 text-sm text-emerald-100">
            {estadoNavegacao.mensagem}
          </p>
        ) : <span />}
        <Link
          to="/admin/produtos/novo"
          className="min-h-12 shrink-0 inline-flex items-center rounded-lg bg-[#38BDF8] px-5 font-bold text-slate-950"
        >
          Cadastrar produto
        </Link>
      </div>

      {erroOperacao && (
        <p role="alert" className="mb-4 rounded-lg border border-red-500/50 bg-red-950/40 p-3 text-red-100">
          {erroOperacao}
        </p>
      )}

      <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="flex flex-col gap-2 text-sm font-semibold text-slate-200">
          Buscar
          <input
            type="search"
            value={busca}
            onChange={(event) => setBusca(event.target.value)}
            placeholder="Nome do produto"
            className="min-h-12 rounded-lg border border-slate-600 bg-[#1E293B] px-3 text-base text-white"
          />
        </label>
        <label className="flex flex-col gap-2 text-sm font-semibold text-slate-200">
          Categoria
          <select
            value={categoria}
            onChange={(event) => setCategoria(event.target.value as 'todas' | Categoria)}
            className="min-h-12 rounded-lg border border-slate-600 bg-[#1E293B] px-3 text-base text-white"
          >
            <option value="todas">Todas as categorias</option>
            {(Object.keys(rotulosCategoria) as Categoria[]).map((valor) => (
              <option key={valor} value={valor}>{rotulosCategoria[valor]}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-2 text-sm font-semibold text-slate-200">
          Situação
          <select
            value={situacao}
            onChange={(event) => setSituacao(event.target.value as SituacaoProduto)}
            className="min-h-12 rounded-lg border border-slate-600 bg-[#1E293B] px-3 text-base text-white"
          >
            <option value="todos">Todos</option>
            <option value="ativos">Ativos</option>
            <option value="inativos">Inativos</option>
          </select>
        </label>
        <label className="flex flex-col gap-2 text-sm font-semibold text-slate-200">
          Ordenar por
          <select
            value={ordenacao}
            onChange={(event) => setOrdenacao(event.target.value as OrdenacaoProduto)}
            className="min-h-12 rounded-lg border border-slate-600 bg-[#1E293B] px-3 text-base text-white"
          >
            <option value="nome">Nome</option>
            <option value="preco">Preço</option>
          </select>
        </label>
      </div>

      <p aria-live="polite" className="mb-3 text-sm font-semibold text-slate-300">
        {filtrados.length} de {produtos.length} produtos
      </p>
      <p aria-live="polite" className="sr-only">
        {filtrados.length} {filtrados.length === 1 ? 'produto encontrado' : 'produtos encontrados'}
      </p>

      {produtos.length > 0 && (
        <div className="mb-5 space-y-2">
          {(Object.keys(rotulosCategoria) as Categoria[]).map((valor) => {
          const ativos = contagem[valor].ativos
          if (ativos === 0) {
            return (
              <p key={valor} role="alert" className="rounded-lg border border-amber-500/50 bg-amber-950/30 p-3 text-sm text-amber-100">
                Sem produtos ativos em {rotulosCategoria[valor]}: essa categoria não aparecerá nos orçamentos
              </p>
            )
          }
          if (ativos > 1) {
            return (
              <p key={valor} className="rounded-lg border border-slate-700 bg-[#1E293B] p-3 text-sm text-slate-200">
                A demanda é dividida igualmente entre os {ativos} produtos ativos desta categoria
              </p>
            )
          }
          return null
          })}
        </div>
      )}

      {produtos.length === 0 ? (
        <div className="rounded-2xl border border-slate-700 bg-[#1E293B] p-6 text-center">
          <p className="text-slate-300">Nenhum produto cadastrado.</p>
          <Link
            to="/admin/produtos/novo"
            className="mt-5 inline-flex min-h-12 items-center justify-center rounded-lg bg-[#38BDF8] px-5 font-bold text-slate-950"
          >
            Cadastrar primeiro produto
          </Link>
        </div>
      ) : filtrados.length === 0 ? (
        <div className="rounded-2xl border border-slate-700 bg-[#1E293B] p-6">
          <p className="text-slate-300">Nenhum produto encontrado com esses filtros.</p>
        </div>
      ) : desktop ? (
        <div className="overflow-x-auto rounded-2xl border border-slate-700">
          <table className="w-full border-collapse text-left">
            <caption className="sr-only">Produtos da padaria</caption>
            <thead className="bg-[#1E293B] text-sm text-slate-300">
              <tr>
                <th scope="col" className="px-4 py-3">Nome</th>
                <th scope="col" className="px-4 py-3">Categoria</th>
                <th scope="col" className="px-4 py-3">Preço</th>
                <th scope="col" className="px-4 py-3">Rendimento</th>
                <th scope="col" className="px-4 py-3">Passo</th>
                <th scope="col" className="px-4 py-3">Situação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-700 bg-slate-900">
              {filtrados.map((produto) => (
                <tr
                  key={produto.id}
                  className={estadoNavegacao?.destaqueId === produto.id ? 'bg-sky-950/50 ring-2 ring-inset ring-sky-400' : ''}
                >
                  <th scope="row" className="px-4 py-4 font-semibold">
                    <Link to={`/admin/produtos/${produto.id}`} className="underline decoration-slate-500 underline-offset-4">
                      {produto.nome}
                    </Link>
                  </th>
                  <td className="px-4 py-4">{rotulosCategoria[produto.categoria]}</td>
                  <td className="px-4 py-4">{formatarMoeda(produto.preco)}</td>
                  <td className="px-4 py-4">{formatarQuantidade(produto.rendimento)}</td>
                  <td className="px-4 py-4">{formatarQuantidade(produto.passo)}</td>
                  <td className="px-4 py-4">
                    <div className="flex items-center gap-3">
                      {interruptor(produto)}
                      <span>{produto.ativo ? 'Ativo' : 'Inativo'}</span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid gap-3">
          {filtrados.map((produto) => (
            <article
              key={produto.id}
              className={`rounded-2xl border p-4 ${
                estadoNavegacao?.destaqueId === produto.id
                  ? 'border-sky-400 bg-sky-950/40 ring-2 ring-sky-400'
                  : 'border-slate-700 bg-[#1E293B]'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-bold">
                    <Link to={`/admin/produtos/${produto.id}`} className="underline decoration-slate-500 underline-offset-4">
                      {produto.nome}
                    </Link>
                  </h2>
                  <p className="mt-1 text-sm text-slate-300">{rotulosCategoria[produto.categoria]}</p>
                </div>
                {interruptor(produto)}
              </div>
              <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                <div>
                  <dt className="text-slate-400">Preço</dt>
                  <dd className="mt-1 font-semibold">{formatarMoeda(produto.preco)}</dd>
                </div>
                <div>
                  <dt className="text-slate-400">Rendimento</dt>
                  <dd className="mt-1 font-semibold">{formatarQuantidade(produto.rendimento)}</dd>
                </div>
                <div>
                  <dt className="text-slate-400">Passo</dt>
                  <dd className="mt-1 font-semibold">{formatarQuantidade(produto.passo)}</dd>
                </div>
                <div>
                  <dt className="text-slate-400">Situação</dt>
                  <dd className="mt-1 font-semibold">{produto.ativo ? 'Ativo' : 'Inativo'}</dd>
                </div>
              </dl>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}

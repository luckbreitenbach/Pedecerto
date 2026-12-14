import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { formatarMoeda } from '../../lib/formatacao'
import {
  filtrarPedidos,
  formatarDataPedido,
  formatarProtocolo,
  paginarPedidos,
  type PedidoLista,
  type PeriodoPedido,
} from '../../lib/pedidos'
import { rotularTipoEvento } from '../../lib/rotulos'
import { getSupabaseClient } from '../../lib/supabase'

type Props = { padariaId: string; slugPadaria: string }

type RegraEvento = {
  tipo_evento: string
  rotulo: string | null
}

export function PedidosPage({ padariaId, slugPadaria }: Props) {
  const [estado, setEstado] = useState<'carregando' | 'pronto' | 'erro'>('carregando')
  const [pedidos, setPedidos] = useState<PedidoLista[]>([])
  const [rotulosEventos, setRotulosEventos] = useState<Record<string, string>>({})
  const [periodo, setPeriodo] = useState<PeriodoPedido>('todos')
  const [tipoEvento, setTipoEvento] = useState('todos')
  const [busca, setBusca] = useState('')
  const [pagina, setPagina] = useState(1)
  const [statusCopia, setStatusCopia] = useState('')
  const [tentativa, setTentativa] = useState(0)

  useEffect(() => {
    let ativo = true
    async function carregar() {
      setEstado('carregando')
      try {
        const supabase = getSupabaseClient()
        const [resultadoPedidos, resultadoRegras] = await Promise.all([
          supabase
            .from('orcamentos')
            .select('id, tipo_evento, adultos, criancas, com_refeicao, total, nome_cliente, criado_em')
            .eq('padaria_id', padariaId)
            .order('criado_em', { ascending: false }),
          supabase
            .from('regras_consumo')
            .select('tipo_evento, rotulo')
            .eq('padaria_id', padariaId),
        ])
        if (!ativo) return
        if (resultadoPedidos.error || resultadoRegras.error) throw new Error('Falha')

        setPedidos((resultadoPedidos.data ?? []) as PedidoLista[])
        const rotulos: Record<string, string> = {}
        for (const regra of (resultadoRegras.data ?? []) as RegraEvento[]) {
          rotulos[regra.tipo_evento] = rotularTipoEvento(regra.tipo_evento, regra.rotulo)
        }
        setRotulosEventos(rotulos)
        setEstado('pronto')
      } catch {
        if (ativo) setEstado('erro')
      }
    }
    void carregar()
    return () => {
      ativo = false
    }
  }, [padariaId, tentativa])

  useEffect(() => {
    setPagina(1)
  }, [periodo, tipoEvento, busca])

  const eventos = useMemo(
    () =>
      [...new Set(pedidos.map((pedido) => pedido.tipo_evento))]
        .sort((a, b) =>
          (rotulosEventos[a] ?? rotularTipoEvento(a))
            .localeCompare(rotulosEventos[b] ?? rotularTipoEvento(b), 'pt-BR'),
        ),
    [pedidos, rotulosEventos],
  )

  const filtrados = useMemo(
    () =>
      filtrarPedidos(pedidos, {
        periodo,
        tipoEvento,
        busca,
      }),
    [pedidos, periodo, tipoEvento, busca],
  )
  const totalPaginas = Math.max(1, Math.ceil(filtrados.length / 20))
  const paginaSegura = Math.min(pagina, totalPaginas)
  const pedidosPagina = paginarPedidos(filtrados, paginaSegura)

  async function copiarLink() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/${slugPadaria}`)
      setStatusCopia('Link público copiado.')
    } catch {
      setStatusCopia('Não foi possível copiar o link.')
    }
  }

  if (estado === 'carregando') {
    return (
      <section aria-busy="true" aria-label="Carregando pedidos">
        <h1 className="text-3xl font-bold">Pedidos</h1>
        <div className="mt-6 h-14 animate-pulse rounded-xl bg-slate-800" />
        <div className="mt-4 h-96 animate-pulse rounded-2xl bg-slate-800" />
      </section>
    )
  }

  if (estado === 'erro') {
    return (
      <section role="alert">
        <h1 className="text-3xl font-bold">Pedidos</h1>
        <p className="mt-5 text-slate-300">Não foi possível carregar os pedidos.</p>
        <button
          type="button"
          onClick={() => setTentativa((valor) => valor + 1)}
          className="mt-5 min-h-12 rounded-lg bg-[#38BDF8] px-5 font-bold text-slate-950"
        >
          Tentar de novo
        </button>
      </section>
    )
  }

  if (pedidos.length === 0) {
    return (
      <section>
        <h1 className="text-3xl font-bold">Pedidos</h1>
        <div className="mt-6 rounded-2xl border border-slate-700 bg-[#1E293B] p-5 sm:p-6">
          <h2 className="text-xl font-bold">Nenhum pedido ainda</h2>
          <p className="mt-2 break-all text-slate-300">
            Compartilhe o link público da padaria para receber o primeiro pedido.
          </p>
          <p className="mt-3 rounded-lg bg-slate-950 px-3 py-3 text-slate-200">
            {window.location.origin}/{slugPadaria}
          </p>
          <button
            type="button"
            onClick={() => void copiarLink()}
            className="mt-4 min-h-12 rounded-lg bg-[#38BDF8] px-5 font-bold text-slate-950"
          >
            Copiar link público
          </button>
          <p role="status" aria-live="polite" className="mt-3 min-h-6 text-sm text-slate-300">
            {statusCopia}
          </p>
        </div>
      </section>
    )
  }

  return (
    <section>
      <h1 className="text-3xl font-bold">Pedidos</h1>
      <p role="status" aria-live="polite" className="mt-3 text-sm text-slate-300">
        {filtrados.length} {filtrados.length === 1 ? 'pedido encontrado' : 'pedidos encontrados'}
      </p>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="flex flex-col gap-2 text-sm font-semibold">
          Período
          <select
            value={periodo}
            onChange={(event) => setPeriodo(event.target.value as PeriodoPedido)}
            className="min-h-12 rounded-lg border border-slate-600 bg-[#1E293B] px-3"
          >
            <option value="hoje">Hoje</option>
            <option value="7-dias">Últimos 7 dias</option>
            <option value="30-dias">Últimos 30 dias</option>
            <option value="todos">Todos</option>
          </select>
        </label>
        <label className="flex flex-col gap-2 text-sm font-semibold">
          Tipo de evento
          <select
            value={tipoEvento}
            onChange={(event) => setTipoEvento(event.target.value)}
            className="min-h-12 rounded-lg border border-slate-600 bg-[#1E293B] px-3"
          >
            <option value="todos">Todos os eventos</option>
            {eventos.map((evento) => (
              <option key={evento} value={evento}>
                {rotulosEventos[evento] ?? rotularTipoEvento(evento)}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-2 text-sm font-semibold sm:col-span-2">
          Buscar
          <input
            type="search"
            value={busca}
            onChange={(event) => setBusca(event.target.value)}
            placeholder="Nome do cliente ou protocolo"
            className="min-h-12 rounded-lg border border-slate-600 bg-[#1E293B] px-3"
          />
        </label>
      </div>

      {pedidosPagina.length === 0 ? (
        <p className="mt-6 rounded-2xl border border-slate-700 bg-[#1E293B] p-5 text-slate-300">
          Nenhum pedido corresponde aos filtros.
        </p>
      ) : (
        <>
          <div className="mt-5 hidden overflow-hidden rounded-2xl border border-slate-700 md:block">
            <table className="w-full table-fixed border-collapse text-left">
              <thead className="bg-[#1E293B]">
                <tr>
                  <th className="px-4 py-3">Data e hora</th>
                  <th className="px-4 py-3">Protocolo</th>
                  <th className="px-4 py-3">Cliente</th>
                  <th className="px-4 py-3">Evento</th>
                  <th className="px-4 py-3">Convidados</th>
                  <th className="px-4 py-3 text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {pedidosPagina.map((pedido) => (
                  <tr key={pedido.id} className="border-t border-slate-700">
                    <LinhaPedido pedido={pedido} rotulo={rotulosEventos[pedido.tipo_evento]} />
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-5 grid gap-3 md:hidden">
            {pedidosPagina.map((pedido) => (
              <Link
                key={pedido.id}
                to={`/admin/pedidos/${pedido.id}`}
                className="rounded-2xl border border-slate-700 bg-[#1E293B] p-4"
              >
                <CartaoPedido pedido={pedido} rotulo={rotulosEventos[pedido.tipo_evento]} />
              </Link>
            ))}
          </div>
        </>
      )}

      <nav aria-label="Paginação dos pedidos" className="mt-5 flex items-center justify-between gap-3">
        <button
          type="button"
          disabled={paginaSegura <= 1}
          onClick={() => setPagina((valor) => Math.max(1, valor - 1))}
          className="min-h-11 rounded-lg border border-slate-500 px-4 font-semibold disabled:opacity-50"
        >
          Anterior
        </button>
        <span aria-live="polite" className="text-sm text-slate-300">
          Página {paginaSegura} de {totalPaginas}
        </span>
        <button
          type="button"
          disabled={paginaSegura >= totalPaginas}
          onClick={() => setPagina((valor) => Math.min(totalPaginas, valor + 1))}
          className="min-h-11 rounded-lg border border-slate-500 px-4 font-semibold disabled:opacity-50"
        >
          Próxima
        </button>
      </nav>
    </section>
  )
}

function LinhaPedido({
  pedido,
  rotulo,
}: {
  pedido: PedidoLista
  rotulo?: string
}) {
  const data = formatarDataPedido(pedido.criado_em)
  return (
    <>
      <td className="px-4 py-4">
        <div>{data.data}</div>
        <div className="text-sm text-slate-400">{data.hora}</div>
      </td>
      <td className="px-4 py-4 font-mono">
        <Link to={`/admin/pedidos/${pedido.id}`}>
          {formatarProtocolo(pedido.id)}
        </Link>
      </td>
      <td className="px-4 py-4">{pedido.nome_cliente}</td>
      <td className="px-4 py-4">{rotulo ?? rotularTipoEvento(pedido.tipo_evento)}</td>
      <td className="px-4 py-4">{pedido.adultos + pedido.criancas}</td>
      <td className="px-4 py-4 text-right font-semibold">{formatarMoeda(pedido.total)}</td>
    </>
  )
}

function CartaoPedido({
  pedido,
  rotulo,
}: {
  pedido: PedidoLista
  rotulo?: string
}) {
  const data = formatarDataPedido(pedido.criado_em)
  return (
    <article>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-bold">{pedido.nome_cliente}</p>
          <p className="mt-1 font-mono text-sm text-slate-300">
            {formatarProtocolo(pedido.id)}
          </p>
        </div>
        <p className="font-semibold">{formatarMoeda(pedido.total)}</p>
      </div>
      <p className="mt-3 text-sm text-slate-300">
        {data.data} às {data.hora} · {pedido.adultos + pedido.criancas} convidados
      </p>
      <p className="mt-1 text-sm text-slate-300">
        {rotulo ?? rotularTipoEvento(pedido.tipo_evento)}
      </p>
    </article>
  )
}

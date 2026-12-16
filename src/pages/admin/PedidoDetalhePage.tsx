import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { BotaoBaixarPdfOrcamento } from '../../components/BotaoBaixarPdfOrcamento'
import { BotaoImprimirOrcamento } from '../../components/BotaoImprimirOrcamento'
import type { Categoria } from '../../lib/database.types'
import { formatarMoeda } from '../../lib/formatacao'
import { montarModeloOrcamento } from '../../lib/modeloOrcamento'
import { formatarDataPedido, formatarProtocolo } from '../../lib/pedidos'
import { rotularTipoEvento, rotulosCategoria } from '../../lib/rotulos'
import { getSupabaseClient } from '../../lib/supabase'
import {
  ehTelefone,
  montarLinkWhatsApp,
  montarMensagemParaCliente,
  normalizarTelefoneBR,
} from '../../lib/whatsapp'

type Props = {
  padariaId: string
  padariaNome?: string
  /** WhatsApp já carregado pelo painel (usePadariaDoDono); sem leitura nova. */
  padariaWhatsapp?: string | null
}

type Pedido = {
  id: string
  tipo_evento: string
  adultos: number
  criancas: number
  com_refeicao: boolean
  total: number
  nome_cliente: string
  contato_cliente: string
  criado_em: string
}

type ItemPedido = {
  id: string
  produto_id: string
  quantidade: number
  subtotal: number
}

type ProdutoPedido = {
  id: string
  nome: string
  categoria: Categoria
}

export function PedidoDetalhePage({
  padariaId,
  padariaNome = 'Minha padaria',
  padariaWhatsapp = null,
}: Props) {
  const { id } = useParams()
  const [estado, setEstado] = useState<'carregando' | 'pronto' | 'nao-encontrado' | 'erro'>('carregando')
  const [pedido, setPedido] = useState<Pedido | null>(null)
  const [rotuloEvento, setRotuloEvento] = useState('')
  const [itens, setItens] = useState<Array<ItemPedido & { produto: ProdutoPedido }>>([])
  const [statusCopia, setStatusCopia] = useState('')
  const [tentativa, setTentativa] = useState(0)

  useEffect(() => {
    let ativo = true
    async function carregar() {
      if (!id) {
        setEstado('nao-encontrado')
        return
      }
      setEstado('carregando')
      setStatusCopia('')
      try {
        const supabase = getSupabaseClient()
        const resultadoPedido = await supabase
          .from('orcamentos')
          .select('id, tipo_evento, adultos, criancas, com_refeicao, total, nome_cliente, contato_cliente, criado_em')
          .eq('padaria_id', padariaId)
          .eq('id', id)
          .maybeSingle()

        if (!ativo) return
        if (resultadoPedido.error) throw new Error('Falha')
        if (!resultadoPedido.data) {
          setPedido(null)
          setEstado('nao-encontrado')
          return
        }

        const pedidoEncontrado = resultadoPedido.data as Pedido
        const [resultadoItens, resultadoRegra] = await Promise.all([
          supabase
            .from('itens_orcamento')
            .select('id, produto_id, quantidade, subtotal')
            .eq('orcamento_id', pedidoEncontrado.id),
          supabase
            .from('regras_consumo')
            .select('tipo_evento, rotulo')
            .eq('padaria_id', padariaId)
            .eq('tipo_evento', pedidoEncontrado.tipo_evento)
            .maybeSingle(),
        ])
        if (!ativo) return
        if (resultadoItens.error || resultadoRegra.error) throw new Error('Falha')

        const itensEncontrados = (resultadoItens.data ?? []) as ItemPedido[]
        const produtoIds = [...new Set(itensEncontrados.map((item) => item.produto_id))]
        let produtos: ProdutoPedido[] = []
        if (produtoIds.length > 0) {
          const resultadoProdutos = await supabase
            .from('produtos')
            .select('id, nome, categoria')
            .eq('padaria_id', padariaId)
            .in('id', produtoIds)
          if (!ativo) return
          if (resultadoProdutos.error) throw new Error('Falha')
          produtos = (resultadoProdutos.data ?? []) as ProdutoPedido[]
        }

        const produtosPorId = new Map(produtos.map((produto) => [produto.id, produto]))
        setPedido(pedidoEncontrado)
        setRotuloEvento(
          rotularTipoEvento(
            pedidoEncontrado.tipo_evento,
            resultadoRegra.data?.rotulo,
          ),
        )
        setItens(
          itensEncontrados
            .filter((item) => produtosPorId.has(item.produto_id))
            .map((item) => ({
              ...item,
              produto: produtosPorId.get(item.produto_id)!,
            })),
        )
        setEstado('pronto')
      } catch {
        if (ativo) setEstado('erro')
      }
    }
    void carregar()
    return () => {
      ativo = false
    }
  }, [id, padariaId, tentativa])

  async function copiarContato() {
    if (!pedido?.contato_cliente) return
    try {
      await navigator.clipboard.writeText(pedido.contato_cliente)
      setStatusCopia('Contato copiado.')
    } catch {
      setStatusCopia('Não foi possível copiar o contato.')
    }
  }

  if (estado === 'carregando') {
    return (
      <section aria-busy="true" aria-label="Carregando pedido">
        <h1 className="text-3xl font-bold">Pedido</h1>
        <div className="mt-6 h-32 animate-pulse rounded-2xl bg-slate-800" />
        <div className="mt-4 h-64 animate-pulse rounded-2xl bg-slate-800" />
      </section>
    )
  }

  if (estado === 'erro') {
    return (
      <section role="alert">
        <h1 className="text-3xl font-bold">Pedido</h1>
        <p className="mt-5 text-slate-300">Não foi possível carregar o pedido.</p>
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

  if (estado === 'nao-encontrado' || !pedido) {
    return (
      <section>
        <h1 className="text-3xl font-bold">Pedido não encontrado</h1>
        <Link
          to="/admin/pedidos"
          className="mt-5 inline-flex min-h-12 items-center rounded-lg border border-[#38BDF8] px-5 font-semibold text-[#38BDF8]"
        >
          Voltar aos pedidos
        </Link>
      </section>
    )
  }

  const data = formatarDataPedido(pedido.criado_em)
  const categorias: Categoria[] = ['salgado', 'doce', 'bolo', 'bebida']
  const telefoneCliente = ehTelefone(pedido.contato_cliente)
    ? normalizarTelefoneBR(pedido.contato_cliente)
    : null
  const protocolo = formatarProtocolo(pedido.id)
  const mensagemCliente = montarMensagemParaCliente({
    nome: pedido.nome_cliente,
    padaria: padariaNome,
    protocolo,
    tipoEvento: rotuloEvento,
    adultos: pedido.adultos,
  })
  const emailCliente = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
    pedido.contato_cliente.trim(),
  )
    ? pedido.contato_cliente.trim()
    : null
  // Documento para impressão com os dados do pedido já lidos nesta página;
  // itens_orcamento não guarda preço unitário, então ele é derivado do
  // subtotal salvo. A duração não é salva e fica fora do documento.
  const modeloDocumento = montarModeloOrcamento({
    id: pedido.id,
    padaria: { nome: padariaNome, whatsapp: padariaWhatsapp },
    emitidoEm: pedido.criado_em,
    evento: {
      tipoEvento: pedido.tipo_evento,
      rotuloTipoEvento: rotuloEvento,
      adultos: pedido.adultos,
      criancas: pedido.criancas,
      comRefeicao: pedido.com_refeicao,
    },
    itens: itens.map((item) => ({
      nome: item.produto.nome,
      categoria: item.produto.categoria,
      quantidade: item.quantidade,
      valorUnitario:
        item.quantidade > 0 ? item.subtotal / item.quantidade : 0,
    })),
    cliente: {
      nome: pedido.nome_cliente,
      contato: pedido.contato_cliente,
    },
  })

  return (
    <section>
      <Link
        to="/admin/pedidos"
        className="inline-block min-h-11 rounded-lg px-2 py-2 font-semibold text-[#38BDF8]"
      >
        ← Voltar aos pedidos
      </Link>
      <h1 className="mt-2 text-3xl font-bold">
        Pedido {formatarProtocolo(pedido.id)}
      </h1>

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <article className="rounded-2xl border border-slate-700 bg-[#1E293B] p-5">
          <h2 className="text-lg font-bold">Resumo do evento</h2>
          <dl className="mt-4 grid gap-3 sm:grid-cols-2">
            <div>
              <dt className="text-sm text-slate-400">Evento</dt>
              <dd className="mt-1 font-semibold">{rotuloEvento}</dd>
            </div>
            <div>
              <dt className="text-sm text-slate-400">Recepção</dt>
              <dd className="mt-1 font-semibold">
                {pedido.com_refeicao ? 'Com refeição' : 'Sem refeição'}
              </dd>
            </div>
            <div>
              <dt className="text-sm text-slate-400">Adultos</dt>
              <dd className="mt-1 font-semibold">{pedido.adultos}</dd>
            </div>
            <div>
              <dt className="text-sm text-slate-400">Crianças</dt>
              <dd className="mt-1 font-semibold">{pedido.criancas}</dd>
            </div>
            <div>
              <dt className="text-sm text-slate-400">Convidados</dt>
              <dd className="mt-1 font-semibold">{pedido.adultos + pedido.criancas}</dd>
            </div>
            <div>
              <dt className="text-sm text-slate-400">Criado em</dt>
              <dd className="mt-1 font-semibold">{data.data} às {data.hora}</dd>
            </div>
          </dl>
        </article>

        <article className="rounded-2xl border border-slate-700 bg-[#1E293B] p-5">
          <h2 className="text-lg font-bold">Cliente</h2>
          <p className="mt-4 font-semibold">{pedido.nome_cliente}</p>
          <p className="mt-1 break-all text-slate-300">{pedido.contato_cliente}</p>
          {telefoneCliente && (
            <a
              href={montarLinkWhatsApp(telefoneCliente.numero, mensagemCliente)}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Chamar o cliente no WhatsApp, abre em uma nova aba"
              className="mt-4 inline-flex min-h-12 items-center rounded-lg bg-[#38BDF8] px-4 font-bold text-slate-950"
            >
              Chamar no WhatsApp
            </a>
          )}
          {emailCliente && (
            <a
              href={`mailto:${emailCliente}?subject=${encodeURIComponent(`Pedido ${protocolo}`)}`}
              className="mt-4 inline-flex min-h-12 items-center rounded-lg border border-[#38BDF8] px-4 font-semibold text-[#38BDF8]"
            >
              Responder por e-mail
            </a>
          )}
          <button
            type="button"
            onClick={() => void copiarContato()}
            className="mt-4 min-h-12 rounded-lg border border-[#38BDF8] px-4 font-semibold text-[#38BDF8]"
          >
            Copiar contato
          </button>
          <p role="status" aria-live="polite" className="mt-3 min-h-6 text-sm text-slate-300">
            {statusCopia}
          </p>
        </article>
      </div>

      <div className="mt-5 grid gap-4">
        {categorias.map((categoria) => {
          const itensCategoria = itens.filter((item) => item.produto.categoria === categoria)
          if (itensCategoria.length === 0) return null
          return (
            <article
              key={categoria}
              className="rounded-2xl border border-slate-700 bg-[#1E293B] p-5"
            >
              <h2 className="text-lg font-bold">{rotulosCategoria[categoria]}</h2>
              <div className="mt-3 divide-y divide-slate-700">
                {itensCategoria.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-4 py-3"
                  >
                    <div>
                      <p className="font-semibold">{item.produto.nome}</p>
                      <p className="text-sm text-slate-300">Quantidade: {item.quantidade}</p>
                    </div>
                    <p className="shrink-0 font-semibold">{formatarMoeda(item.subtotal)}</p>
                  </div>
                ))}
              </div>
            </article>
          )
        })}
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-700 bg-[#1E293B] p-5">
        <p className="text-xl font-bold">Total: {formatarMoeda(pedido.total)}</p>
        <div className="flex flex-wrap gap-3">
          <BotaoImprimirOrcamento
            modelo={modeloDocumento}
            className="min-h-12 rounded-lg border border-[#38BDF8] px-4 font-semibold text-[#38BDF8] transition hover:bg-slate-800"
          />
          <BotaoBaixarPdfOrcamento
            modelo={modeloDocumento}
            className="min-h-12 rounded-lg border border-slate-500 px-4 font-semibold text-slate-100 transition hover:bg-slate-800 disabled:cursor-wait disabled:opacity-70"
          />
        </div>
      </div>
    </section>
  )
}

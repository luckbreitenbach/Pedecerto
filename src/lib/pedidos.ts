export type PeriodoPedido = 'hoje' | '7-dias' | '30-dias' | 'todos'

export type PedidoLista = {
  id: string
  tipo_evento: string
  adultos: number
  criancas: number
  com_refeicao: boolean
  total: number
  nome_cliente: string
  criado_em: string
}

export type FiltrosPedido = {
  periodo: PeriodoPedido
  tipoEvento: string
  busca: string
}

export function normalizarBusca(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('pt-BR')
    .trim()
}

export function formatarProtocolo(id: string): string {
  return id.replace(/-/g, '').slice(0, 8).toLocaleUpperCase('pt-BR')
}

export function formatarDataPedido(
  iso: string,
): { data: string; hora: string } {
  const data = new Date(iso)
  if (!Number.isFinite(data.getTime())) return { data: '—', hora: '—' }

  return {
    data: new Intl.DateTimeFormat('pt-BR', {
      timeZone: 'America/Sao_Paulo',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(data),
    hora: new Intl.DateTimeFormat('pt-BR', {
      timeZone: 'America/Sao_Paulo',
      hour: '2-digit',
      minute: '2-digit',
    }).format(data),
  }
}

function inicioPeriodoSaoPaulo(
  periodo: Exclude<PeriodoPedido, 'todos'>,
  agora: Date,
): Date | null {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(agora)
  const valor = (tipo: string) =>
    partes.find((parte) => parte.type === tipo)?.value ?? ''
  const ano = Number(valor('year'))
  const mes = Number(valor('month'))
  const dia = Number(valor('day'))
  const dias = periodo === 'hoje' ? 0 : periodo === '7-dias' ? 7 : 30
  const inicio = new Date(Date.UTC(ano, mes - 1, dia - dias, 3, 0, 0))
  return Number.isFinite(inicio.getTime()) ? inicio : null
}

export function filtrarPedidos(
  pedidos: readonly PedidoLista[],
  filtros: FiltrosPedido,
  agora = new Date(),
): PedidoLista[] {
  const inicio =
    filtros.periodo === 'todos'
      ? null
      : inicioPeriodoSaoPaulo(filtros.periodo, agora)
  const busca = normalizarBusca(filtros.busca)

  return pedidos
    .filter((pedido) => {
      if (inicio) {
        const criado = new Date(pedido.criado_em)
        if (!Number.isFinite(criado.getTime()) || criado < inicio) return false
      }
      if (
        filtros.tipoEvento !== 'todos'
        && pedido.tipo_evento !== filtros.tipoEvento
      ) {
        return false
      }
      if (busca) {
        const nome = normalizarBusca(pedido.nome_cliente)
        const protocolo = formatarProtocolo(pedido.id)
          .toLocaleLowerCase('pt-BR')
        if (!nome.includes(busca) && !protocolo.includes(busca)) return false
      }
      return true
    })
    .sort(
      (a, b) =>
        new Date(b.criado_em).getTime()
        - new Date(a.criado_em).getTime(),
    )
}

export function paginarPedidos(
  pedidos: readonly PedidoLista[],
  pagina: number,
  tamanhoPagina = 20,
): PedidoLista[] {
  const tamanho = Number.isFinite(tamanhoPagina)
    ? Math.max(1, Math.floor(tamanhoPagina))
    : 20
  const paginaSegura = Number.isFinite(pagina)
    ? Math.max(1, Math.floor(pagina))
    : 1
  const inicio = (paginaSegura - 1) * tamanho
  return pedidos.slice(inicio, inicio + tamanho)
}

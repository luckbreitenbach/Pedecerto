export const NOME_DO_APP = 'Pedecerto'

export type TipoTelefone = 'celular' | 'fixo'

export type TelefoneNormalizado = {
  numero: string
  tipo: TipoTelefone
}

export type ItemMensagemPadaria = {
  nome?: string
  name?: string
  unidade?: string
  quantidade?: number
  qty?: number
  subtotal?: number
  preco?: number
  valor?: number
  valorUnitario?: number
  produto?: {
    nome?: string
    categoria?: string
    rendimento?: number
    preco?: number
  }
}

export type DadosMensagemPadaria = {
  nomeApp?: string
  protocolo: string
  tipoEvento?: string
  evento?: string
  adultos: number
  criancas?: number
  duracaoHoras?: number
  duracao?: number
  comRefeicao?: boolean
  itens?: readonly ItemMensagemPadaria[]
  resultado?: {
    itens?: readonly ItemMensagemPadaria[]
    total?: number
  }
  total?: number
  nome?: string
  nomeCliente?: string
  contato?: string
  contatoCliente?: string
}

export type DadosMensagemCliente = {
  nomeCliente?: string
  nome?: string
  padaria?: string
  nomePadaria?: string
  protocolo: string
  tipoEvento?: string
  evento?: string
  adultos: number
}

const formatadorMoeda = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
})

const formatadorQuantidade = new Intl.NumberFormat('pt-BR', {
  maximumFractionDigits: 1,
})

function formatarMoeda(valor: number): string {
  if (!Number.isFinite(valor)) return 'R$ 0,00'
  return formatadorMoeda.format(valor).replace(/\u00a0/g, ' ')
}

function formatarQuantidade(valor: number): string {
  return formatadorQuantidade.format(valor)
}

export function normalizarTelefoneBR(
  texto: unknown,
): TelefoneNormalizado | null {
  if (typeof texto !== 'string' || texto.trim() === '') return null
  if (/[A-Za-zÀ-ÿ]/.test(texto)) return null

  let digitos = texto.replace(/\D/g, '')
  if (!digitos) return null

  digitos = digitos.replace(/^0+/, '')
  if (!digitos) return null

  if (digitos.startsWith('55') && digitos.length >= 12) {
    digitos = digitos.slice(2)
  }

  if (/^(\d)\1+$/.test(digitos)) return null
  if (digitos.length !== 10 && digitos.length !== 11) return null

  const ddd = Number(digitos.slice(0, 2))
  if (ddd < 11 || ddd > 99) return null

  const numeroLocal = digitos.slice(2)
  if (numeroLocal.length === 9) {
    if (!numeroLocal.startsWith('9')) return null
    return criarTelefoneNormalizado(`55${digitos}`, 'celular')
  }

  if (numeroLocal.length === 8 && !numeroLocal.startsWith('9')) {
    return criarTelefoneNormalizado(`55${digitos}`, 'fixo')
  }

  return null
}

function criarTelefoneNormalizado(
  numero: string,
  tipo: TipoTelefone,
): TelefoneNormalizado {
  const telefone: TelefoneNormalizado & {
    readonly telefone?: string
    readonly internacional?: string
  } = { numero, tipo }
  Object.defineProperties(telefone, {
    telefone: { value: numero, enumerable: false },
    internacional: { value: numero, enumerable: false },
  })
  return telefone
}

export function ehTelefone(texto: unknown): boolean {
  return normalizarTelefoneBR(texto)?.tipo === 'celular'
}

export function montarLinkWhatsApp(
  telefoneInternacional: string,
  mensagem: string,
): string {
  return `https://wa.me/${telefoneInternacional}?text=${encodeURIComponent(mensagem)}`
}

function nomeItem(item: ItemMensagemPadaria): string {
  return item.nome ?? item.name ?? item.produto?.nome ?? 'Item'
}

function unidadeItem(item: ItemMensagemPadaria): string | undefined {
  if (item.unidade) return item.unidade
  if (item.produto?.rendimento !== undefined) {
    return item.produto.rendimento >= 100 ? 'cento' : 'unidade'
  }
  return undefined
}

function quantidadeItem(item: ItemMensagemPadaria): number {
  return item.quantidade ?? item.qty ?? 0
}

function valorItem(item: ItemMensagemPadaria): number {
  if (item.subtotal !== undefined) return item.subtotal
  if (item.valor !== undefined) return item.valor
  if (item.valorUnitario !== undefined) {
    return item.valorUnitario * quantidadeItem(item)
  }
  if (item.preco !== undefined) return item.preco * quantidadeItem(item)
  if (item.produto?.preco !== undefined) {
    return item.produto.preco * quantidadeItem(item)
  }
  return 0
}

function linhaItem(item: ItemMensagemPadaria): string {
  const nome = nomeItem(item)
  const unidade = unidadeItem(item)
  const prefixo = unidade ? `${nome} (${unidade})` : nome
  return `• ${prefixo}: ${formatarQuantidade(quantidadeItem(item))} = ${formatarMoeda(valorItem(item))}`
}

function formatarContatoParaMensagem(contato: string): string {
  const normalizado = normalizarTelefoneBR(contato)
  if (!normalizado) return contato
  const local = normalizado.numero.slice(2)
  const ddd = local.slice(0, 2)
  const numero = local.slice(2)
  if (normalizado.tipo === 'celular') {
    return `(${ddd}) ${numero.slice(0, 5)}-${numero.slice(5)}`
  }
  return `(${ddd}) ${numero.slice(0, 4)}-${numero.slice(4)}`
}

export function montarMensagemParaPadaria(dados: DadosMensagemPadaria): string {
  const tipoEvento = dados.tipoEvento ?? dados.evento ?? 'Evento'
  const criancas = dados.criancas
  const duracao = dados.duracaoHoras ?? dados.duracao
  const eventos: string[] = [`Evento: ${tipoEvento}, ${dados.adultos} adultos`]
  if (criancas !== undefined) eventos.push(`${criancas} crianças`)
  let linhaEvento = eventos.join(' e ')
  if (duracao !== undefined) linhaEvento += `, ${formatarQuantidade(duracao)} h`
  linhaEvento += dados.comRefeicao ? ', com refeição.' : ', sem refeição.'

  const itensFonte = dados.itens
    ?? dados.resultado?.itens
    ?? []
  const total = dados.total
    ?? dados.resultado?.total
    ?? itensFonte.reduce((soma, item) => soma + valorItem(item), 0)
  const nome = dados.nome ?? dados.nomeCliente ?? ''
  const contato = dados.contato ?? dados.contatoCliente ?? ''
  const nomeApp = dados.nomeApp ?? NOME_DO_APP

  const cabecalho = [
    `Olá! Fiz um orçamento pelo [${nomeApp}] (protocolo ${dados.protocolo}).`,
    linhaEvento,
    'Itens:',
  ]

  const linhasItens = itensFonte.map(linhaItem)
  let mensagem = [
    cabecalho.join('\n'),
    ...linhasItens,
    `Total estimado: ${formatarMoeda(total)}`,
    `Nome: ${nome}`,
    `Contato: ${formatarContatoParaMensagem(contato)}`,
  ].join('\n')

  if (mensagem.length <= 1400) return mensagem

  let quantidadeMostrada = 0
  while (quantidadeMostrada < itensFonte.length) {
    const mostrados = itensFonte.slice(0, quantidadeMostrada + 1).map(linhaItem)
    const restante = itensFonte.length - quantidadeMostrada - 1
    const sufixo = `\n... e mais ${restante} itens (veja o pedido completo no sistema)`
    const candidato = [cabecalho.join('\n'), ...mostrados, sufixo].join('\n')
    if (candidato.length > 1400) break
    quantidadeMostrada++
  }

  const restantes = itensFonte.length - quantidadeMostrada
  const sufixo = `\n... e mais ${restantes} itens (veja o pedido completo no sistema)`
  return [
    cabecalho.join('\n'),
    ...itensFonte.slice(0, quantidadeMostrada).map(linhaItem),
    sufixo,
  ].join('\n')
}

export function montarMensagemParaCliente(
  dados: DadosMensagemCliente,
): string {
  const nome = dados.nomeCliente ?? dados.nome ?? ''
  const padaria = dados.nomePadaria ?? dados.padaria ?? '[PADARIA]'
  const evento = dados.tipoEvento ?? dados.evento ?? 'Evento'
  return `Olá, ${nome}! Aqui é da ${padaria}. Recebi seu pedido (protocolo ${dados.protocolo}) para ${evento} com ${dados.adultos} adultos. Posso confirmar os itens e o valor com você?`
}

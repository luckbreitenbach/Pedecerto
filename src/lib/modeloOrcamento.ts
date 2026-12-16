import type { Categoria } from './database.types'
import { formatarMoeda, formatarQuantidade } from './formatacao'
import { formatarProtocolo } from './pedidos'
import { rotularTipoEvento, rotulosCategoria } from './rotulos'
import { normalizarTelefoneBR } from './whatsapp'

/**
 * Modelo de dados do documento de orçamento.
 *
 * `montarModeloOrcamento` é uma função pura: não usa Supabase nem React.
 * Ela recebe os dados já buscados (pelo cliente ou pelo painel) e devolve
 * tudo pronto para renderizar, com valores numéricos e formatados.
 *
 * De onde vêm os dados no app:
 * - Cliente: resultado do cálculo (`produto.nome`, `produto.categoria`,
 *   `produto.preco` como `valorUnitario`, `quantidade`) e o id gerado ao
 *   salvar o pedido.
 * - Painel: `orcamentos` (id, tipo_evento, adultos, criancas,
 *   com_refeicao, nome_cliente, contato_cliente, criado_em) e
 *   `itens_orcamento` (quantidade, subtotal) junto do produto (nome,
 *   categoria). Como `itens_orcamento` não guarda o preço unitário,
 *   o painel pode passar `valorUnitario = subtotal / quantidade`.
 * - A duração do evento não é salva em `orcamentos`; por isso
 *   `duracaoHoras` é opcional e some do documento quando ausente.
 */

export type ItemEntradaOrcamento = {
  nome: string
  categoria: Categoria | string
  quantidade: number
  valorUnitario: number
}

export type EntradaModeloOrcamento = {
  /** Id do orçamento (UUID); o protocolo são os 8 primeiros caracteres. */
  id: string
  padaria: {
    nome: string
    whatsapp?: string | null
  }
  /** Data/hora de emissão (ISO ou Date). Formatada em America/Sao_Paulo. */
  emitidoEm: string | Date
  evento: {
    tipoEvento: string
    /** Rótulo amigável salvo na regra de consumo, se houver. */
    rotuloTipoEvento?: string | null
    adultos: number
    criancas?: number | null
    duracaoHoras?: number | null
    comRefeicao: boolean
  }
  itens: readonly ItemEntradaOrcamento[]
  /** Bloco do cliente: só aparece no documento quando informado. */
  cliente?: {
    nome?: string | null
    contato?: string | null
  } | null
}

export type ItemModeloOrcamento = {
  nome: string
  quantidade: number
  quantidadeFormatada: string
  valorUnitario: number
  valorUnitarioFormatado: string
  subtotal: number
  subtotalFormatado: string
}

export type CategoriaModeloOrcamento = {
  categoria: string
  rotulo: string
  itens: ItemModeloOrcamento[]
  subtotal: number
  subtotalFormatado: string
}

export type ModeloOrcamento = {
  titulo: 'Orçamento'
  protocolo: string
  padariaNome: string
  /** WhatsApp formatado, ex.: "(51) 99999-9999"; ausente se não houver. */
  whatsappFormatado?: string
  /** Data e hora de emissão em America/Sao_Paulo; ausente se inválida. */
  emitidoEm?: {
    data: string
    hora: string
    texto: string
  }
  evento: {
    rotuloTipo: string
    adultos: number
    /** Ausente quando não há crianças (0, null ou undefined). */
    criancas?: number
    /** Ausente quando a duração não existe. */
    duracaoHoras?: number
    duracaoFormatada?: string
    comRefeicao: boolean
    /** Ex.: "Aniversário · 20 adultos · 5 crianças · 3 h · sem refeição" */
    resumo: string
  }
  categorias: CategoriaModeloOrcamento[]
  total: number
  totalFormatado: string
  /** Ausente quando nome e contato não foram informados. */
  cliente?: {
    nome?: string
    contato?: string
  }
  rodape: {
    avisoValores: string
    avisoContrato: string
  }
}

const ORDEM_CATEGORIAS: readonly string[] = ['salgado', 'doce', 'bolo', 'bebida']

function arredondarCentavos(valor: number): number {
  return Math.round(valor * 100) / 100
}

function formatarWhatsApp(whatsapp?: string | null): string | undefined {
  const normalizado = normalizarTelefoneBR(whatsapp ?? '')
  if (!normalizado) return undefined
  const local = normalizado.numero.slice(2)
  const ddd = local.slice(0, 2)
  const numero = local.slice(2)
  if (normalizado.tipo === 'celular') {
    return `(${ddd}) ${numero.slice(0, 5)}-${numero.slice(5)}`
  }
  return `(${ddd}) ${numero.slice(0, 4)}-${numero.slice(4)}`
}

function formatarEmissao(emitidoEm: string | Date): ModeloOrcamento['emitidoEm'] {
  const data = emitidoEm instanceof Date ? emitidoEm : new Date(emitidoEm)
  if (!Number.isFinite(data.getTime())) return undefined
  const dataFormatada = new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(data)
  const horaFormatada = new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(data)
  return {
    data: dataFormatada,
    hora: horaFormatada,
    texto: `${dataFormatada} às ${horaFormatada}`,
  }
}

function rotuloDaCategoria(categoria: string): string {
  const conhecido = rotulosCategoria[categoria as Categoria]
  if (conhecido) return conhecido
  return categoria.charAt(0).toLocaleUpperCase('pt-BR') + categoria.slice(1)
}

export function montarModeloOrcamento(
  entrada: EntradaModeloOrcamento,
): ModeloOrcamento {
  const itensValidos = entrada.itens.filter(
    (item) =>
      Number.isFinite(item.quantidade)
      && item.quantidade > 0
      && Number.isFinite(item.valorUnitario),
  )

  const porCategoria = new Map<string, ItemModeloOrcamento[]>()
  for (const item of itensValidos) {
    const subtotal = arredondarCentavos(item.quantidade * item.valorUnitario)
    const itemModelo: ItemModeloOrcamento = {
      nome: item.nome,
      quantidade: item.quantidade,
      quantidadeFormatada: formatarQuantidade(item.quantidade),
      valorUnitario: item.valorUnitario,
      valorUnitarioFormatado: formatarMoeda(item.valorUnitario),
      subtotal,
      subtotalFormatado: formatarMoeda(subtotal),
    }
    const lista = porCategoria.get(item.categoria) ?? []
    lista.push(itemModelo)
    porCategoria.set(item.categoria, lista)
  }

  const categoriasOrdenadas = [...porCategoria.keys()].sort((a, b) => {
    const indiceA = ORDEM_CATEGORIAS.indexOf(a)
    const indiceB = ORDEM_CATEGORIAS.indexOf(b)
    if (indiceA === -1 && indiceB === -1) return 0
    if (indiceA === -1) return 1
    if (indiceB === -1) return -1
    return indiceA - indiceB
  })

  const categorias: CategoriaModeloOrcamento[] = categoriasOrdenadas.map(
    (categoria) => {
      const itens = porCategoria.get(categoria) ?? []
      const subtotal = arredondarCentavos(
        itens.reduce((soma, item) => soma + item.subtotal, 0),
      )
      return {
        categoria,
        rotulo: rotuloDaCategoria(categoria),
        itens,
        subtotal,
        subtotalFormatado: formatarMoeda(subtotal),
      }
    },
  )

  const total = arredondarCentavos(
    categorias.reduce((soma, categoria) => soma + categoria.subtotal, 0),
  )

  const { evento } = entrada
  const criancas =
    evento.criancas !== undefined
    && evento.criancas !== null
    && Number.isFinite(evento.criancas)
    && evento.criancas > 0
      ? evento.criancas
      : undefined
  const duracaoHoras =
    evento.duracaoHoras !== undefined
    && evento.duracaoHoras !== null
    && Number.isFinite(evento.duracaoHoras)
    && evento.duracaoHoras > 0
      ? evento.duracaoHoras
      : undefined
  const rotuloTipo = rotularTipoEvento(evento.tipoEvento, evento.rotuloTipoEvento)

  const partesResumo = [
    rotuloTipo,
    `${evento.adultos} ${evento.adultos === 1 ? 'adulto' : 'adultos'}`,
  ]
  if (criancas !== undefined) {
    partesResumo.push(`${criancas} ${criancas === 1 ? 'criança' : 'crianças'}`)
  }
  if (duracaoHoras !== undefined) {
    partesResumo.push(`${formatarQuantidade(duracaoHoras)} h`)
  }
  partesResumo.push(evento.comRefeicao ? 'com refeição' : 'sem refeição')

  const nomeCliente = entrada.cliente?.nome?.trim() || undefined
  const contatoCliente = entrada.cliente?.contato?.trim() || undefined
  const cliente =
    nomeCliente || contatoCliente
      ? { nome: nomeCliente, contato: contatoCliente }
      : undefined

  return {
    titulo: 'Orçamento',
    protocolo: formatarProtocolo(entrada.id),
    padariaNome: entrada.padaria.nome,
    whatsappFormatado: formatarWhatsApp(entrada.padaria.whatsapp),
    emitidoEm: formatarEmissao(entrada.emitidoEm),
    evento: {
      rotuloTipo,
      adultos: evento.adultos,
      criancas,
      duracaoHoras,
      duracaoFormatada:
        duracaoHoras !== undefined
          ? `${formatarQuantidade(duracaoHoras)} h`
          : undefined,
      comRefeicao: evento.comRefeicao,
      resumo: partesResumo.join(' · '),
    },
    categorias,
    total,
    totalFormatado: formatarMoeda(total),
    cliente,
    rodape: {
      avisoValores:
        'Valores estimados com base na quantidade de convidados. A padaria confirma o preço final.',
      avisoContrato: 'Este orçamento não é um contrato.',
    },
  }
}

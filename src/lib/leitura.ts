import type { ResultadoCalculo } from './calculo'
import { formatarQuantidade } from './formatacao'
import {
  custoMedioPorConvidado,
  subtotalPorCategoria,
} from './resumoResultado'

export type ResumoEventoLeitura = {
  tipoEvento: string
  adultos: number
  criancas: number
  duracaoHoras: number
  comRefeicao: boolean
}

const nomeCategoria: Record<string, string> = {
  salgado: 'Salgados',
  doce: 'Doces',
  bolo: 'Bolos e tortas',
  bebida: 'Bebidas',
}

function valorEmReais(valor: number): string {
  const valorEmCentavos = Math.round(valor * 100)
  const reais = Math.floor(valorEmCentavos / 100)
  const centavos = valorEmCentavos % 100
  const textoReais = `${reais} ${reais === 1 ? 'real' : 'reais'}`

  if (centavos === 0) return textoReais
  return `${textoReais} e ${centavos} centavos`
}

export function montarTextoLeitura(
  resultado: ResultadoCalculo,
  resumo: ResumoEventoLeitura,
): string {
  const duracao = formatarQuantidade(resumo.duracaoHoras)
  const linhas = [
    `Evento ${resumo.tipoEvento}. ${resumo.adultos} adultos e ${resumo.criancas} crianças, total de ${
      resumo.adultos + resumo.criancas
    } convidados. Duração de ${duracao} ${
      resumo.duracaoHoras === 1 ? 'hora' : 'horas'
    }. ${resumo.comRefeicao ? 'Com refeição.' : 'Sem refeição.'}`,
  ]

  const categorias = [...new Set(resultado.itens.map((item) => item.produto.categoria))]
  for (const categoria of categorias) {
    const nome = nomeCategoria[categoria] ?? categoria
    const itens = resultado.itens.filter(
      (item) => item.produto.categoria === categoria && item.quantidade > 0,
    )
    for (const item of itens) {
      const unidade =
        item.produto.rendimento >= 100
          ? item.quantidade === 1
            ? 'cento'
            : 'centos'
          : item.quantidade === 1
            ? 'unidade'
            : 'unidades'
      linhas.push(
        `${nome}: ${item.produto.nome}, ${formatarQuantidade(
          item.quantidade,
        )} ${unidade}, subtotal ${valorEmReais(item.subtotal)}.`,
      )
    }
    linhas.push(
      `Subtotal de ${nome}: ${valorEmReais(
        subtotalPorCategoria(resultado, categoria),
      )}.`,
    )
  }

  linhas.push(`Total geral: ${valorEmReais(resultado.total)}.`)
  linhas.push(
    `Custo médio por convidado: ${valorEmReais(
      custoMedioPorConvidado(
        resultado.total,
        resumo.adultos,
        resumo.criancas,
      ),
    )}.`,
  )
  return linhas.join(' ')
}

import type { ModeloOrcamento } from './modeloOrcamento'
import { gerarNomeArquivoOrcamento } from './nomeArquivoOrcamento'

/**
 * Geração do PDF do orçamento com jsPDF, sob demanda.
 *
 * O jsPDF só é carregado (import dinâmico) quando esta função é chamada,
 * ou seja, ao clicar em "Baixar PDF" — ele não entra no pacote principal.
 * O documento usa fontes padrão (helvetica) com codificação WinAnsi, que
 * cobre os acentos do português, e o texto fica selecionável no PDF.
 *
 * Mesmo conteúdo do DocumentoOrcamento: cabeçalho da padaria, título e
 * protocolo, emissão, resumo do evento, cliente quando houver, tabela
 * agrupada por categoria com subtotais, total geral e os dois avisos.
 * A4, margens de 15 mm, preto sobre branco, bordas finas, cabeçalho da
 * tabela repetido em cada página e total junto da última linha.
 * Nada é enviado ao servidor; o arquivo é gerado no navegador.
 */

const MARGEM = 15
const LARGURA_PAGINA = 210
const ALTURA_PAGINA = 297
const LARGURA_UTIL = LARGURA_PAGINA - MARGEM * 2
const LIMITE_INFERIOR = ALTURA_PAGINA - MARGEM

// Colunas da tabela (x inicial e largura, em mm).
const COLUNA_ITEM = { x: MARGEM, largura: 84 }
const COLUNA_QUANTIDADE = { x: MARGEM + 84, largura: 24 }
const COLUNA_UNITARIO = { x: MARGEM + 108, largura: 34 }
const COLUNA_SUBTOTAL = { x: MARGEM + 142, largura: 38 }
const COLUNAS = [
  COLUNA_ITEM,
  COLUNA_QUANTIDADE,
  COLUNA_UNITARIO,
  COLUNA_SUBTOTAL,
]

type LinhaTabela = {
  tipo: 'categoria' | 'item' | 'subtotal' | 'total'
  rotulo: string
  quantidade?: string
  valorUnitario?: string
  subtotal?: string
}

export type ArquivoPdfOrcamento = {
  nomeArquivo: string
  blob: Blob
}

export async function gerarArquivoPdfOrcamento(
  modelo: ModeloOrcamento,
): Promise<ArquivoPdfOrcamento> {
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' })
  const nomeArquivo = `${gerarNomeArquivoOrcamento(modelo.protocolo, modelo.padariaNome)}.pdf`
  doc.setProperties({
    title: nomeArquivo.replace(/\.pdf$/, ''),
    subject: `Orçamento ${modelo.protocolo}`,
    creator: 'Pedecerto',
  })

  let y = MARGEM

  function garantirEspaco(altura: number) {
    if (y + altura > LIMITE_INFERIOR) {
      doc.addPage()
      y = MARGEM
    }
  }

  function textoQuebrado(
    texto: string,
    tamanho: number,
    estilo: 'normal' | 'bold',
    alturaLinha: number,
    espacamentoDepois = 0,
  ) {
    doc.setFont('helvetica', estilo)
    doc.setFontSize(tamanho)
    const linhas = doc.splitTextToSize(texto, LARGURA_UTIL) as string[]
    for (const linha of linhas) {
      garantirEspaco(alturaLinha)
      doc.text(linha, MARGEM, y + alturaLinha - 1.2)
      y += alturaLinha
    }
    y += espacamentoDepois
  }

  doc.setTextColor(0, 0, 0)
  doc.setDrawColor(120, 120, 120)
  doc.setLineWidth(0.2)

  // Cabeçalho do documento.
  textoQuebrado(modelo.padariaNome, 14, 'bold', 6)
  if (modelo.whatsappFormatado) {
    textoQuebrado(`WhatsApp: ${modelo.whatsappFormatado}`, 10, 'normal', 5)
  }
  y += 2
  textoQuebrado(`${modelo.titulo} ${modelo.protocolo}`, 18, 'bold', 8, 1)
  if (modelo.emitidoEm) {
    textoQuebrado(`Emitido em ${modelo.emitidoEm.texto}`, 10, 'normal', 5)
  }
  y += 3
  textoQuebrado('Resumo do evento', 11, 'bold', 5.5)
  textoQuebrado(modelo.evento.resumo, 10, 'normal', 5)
  if (modelo.cliente) {
    y += 2
    textoQuebrado('Cliente', 11, 'bold', 5.5)
    if (modelo.cliente.nome) {
      textoQuebrado(modelo.cliente.nome, 10, 'normal', 5)
    }
    if (modelo.cliente.contato) {
      textoQuebrado(modelo.cliente.contato, 10, 'normal', 5)
    }
  }
  y += 4
  textoQuebrado(
    `Itens do orçamento ${modelo.protocolo}, agrupados por categoria`,
    9,
    'normal',
    4.5,
    1,
  )

  // Linhas da tabela.
  const linhas: LinhaTabela[] = []
  for (const categoria of modelo.categorias) {
    linhas.push({ tipo: 'categoria', rotulo: categoria.rotulo })
    for (const item of categoria.itens) {
      linhas.push({
        tipo: 'item',
        rotulo: item.nome,
        quantidade: item.quantidadeFormatada,
        valorUnitario: item.valorUnitarioFormatado,
        subtotal: item.subtotalFormatado,
      })
    }
    linhas.push({
      tipo: 'subtotal',
      rotulo: `Subtotal de ${categoria.rotulo}`,
      subtotal: categoria.subtotalFormatado,
    })
  }
  linhas.push({
    tipo: 'total',
    rotulo: 'Total geral',
    subtotal: modelo.totalFormatado,
  })

  const ALTURA_CABECALHO_TABELA = 7

  function desenharCabecalhoTabela() {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(10)
    doc.rect(MARGEM, y, LARGURA_UTIL, ALTURA_CABECALHO_TABELA)
    for (const coluna of COLUNAS.slice(1)) {
      doc.line(coluna.x, y, coluna.x, y + ALTURA_CABECALHO_TABELA)
    }
    const base = y + ALTURA_CABECALHO_TABELA - 2.2
    doc.text('Item', COLUNA_ITEM.x + 2, base)
    doc.text(
      'Quantidade',
      COLUNA_QUANTIDADE.x + COLUNA_QUANTIDADE.largura - 2,
      base,
      { align: 'right' },
    )
    doc.text(
      'Valor unitário',
      COLUNA_UNITARIO.x + COLUNA_UNITARIO.largura - 2,
      base,
      { align: 'right' },
    )
    doc.text(
      'Subtotal',
      COLUNA_SUBTOTAL.x + COLUNA_SUBTOTAL.largura - 2,
      base,
      { align: 'right' },
    )
    y += ALTURA_CABECALHO_TABELA
  }

  function alturaDaLinha(linha: LinhaTabela): number {
    const larguraRotulo =
      linha.tipo === 'item'
        ? COLUNA_ITEM.largura - 4
        : LARGURA_UTIL - COLUNA_SUBTOTAL.largura - 4
    doc.setFont('helvetica', linha.tipo === 'item' ? 'normal' : 'bold')
    doc.setFontSize(linha.tipo === 'total' ? 12 : 10)
    const partes = doc.splitTextToSize(linha.rotulo, larguraRotulo) as string[]
    const alturaLinha = linha.tipo === 'total' ? 5.5 : 4.8
    return Math.max(7, partes.length * alturaLinha + 2.4)
  }

  function desenharLinha(linha: LinhaTabela, altura: number) {
    const negrito = linha.tipo !== 'item'
    doc.setFont('helvetica', negrito ? 'bold' : 'normal')
    doc.setFontSize(linha.tipo === 'total' ? 12 : 10)
    doc.rect(MARGEM, y, LARGURA_UTIL, altura)
    if (linha.tipo === 'item' || linha.tipo === 'subtotal' || linha.tipo === 'total') {
      for (const coluna of COLUNAS.slice(1)) {
        doc.line(coluna.x, y, coluna.x, y + altura)
      }
    }
    const larguraRotulo =
      linha.tipo === 'item'
        ? COLUNA_ITEM.largura - 4
        : LARGURA_UTIL - COLUNA_SUBTOTAL.largura - 4
    const partes = doc.splitTextToSize(linha.rotulo, larguraRotulo) as string[]
    const alturaLinha = linha.tipo === 'total' ? 5.5 : 4.8
    partes.forEach((parte, indice) => {
      doc.text(parte, MARGEM + 2, y + 4.6 + indice * alturaLinha)
    })
    const base = y + 4.6
    if (linha.quantidade) {
      doc.text(
        linha.quantidade,
        COLUNA_QUANTIDADE.x + COLUNA_QUANTIDADE.largura - 2,
        base,
        { align: 'right' },
      )
    }
    if (linha.valorUnitario) {
      doc.text(
        linha.valorUnitario,
        COLUNA_UNITARIO.x + COLUNA_UNITARIO.largura - 2,
        base,
        { align: 'right' },
      )
    }
    if (linha.subtotal) {
      doc.text(
        linha.subtotal,
        COLUNA_SUBTOTAL.x + COLUNA_SUBTOTAL.largura - 2,
        base,
        { align: 'right' },
      )
    }
    y += altura
  }

  desenharCabecalhoTabela()
  linhas.forEach((linha, indice) => {
    const altura = alturaDaLinha(linha)
    // O total geral fica junto da última linha: se o subtotal final e o
    // total não couberem juntos, os dois vão para a página seguinte.
    const proxima = linhas[indice + 1]
    const alturaJunto =
      proxima?.tipo === 'total' ? altura + alturaDaLinha(proxima) : altura
    if (y + alturaJunto > LIMITE_INFERIOR) {
      doc.addPage()
      y = MARGEM
      desenharCabecalhoTabela()
    }
    desenharLinha(linha, altura)
  })

  y += 5
  textoQuebrado(modelo.rodape.avisoValores, 9, 'normal', 4.5, 1)
  textoQuebrado(modelo.rodape.avisoContrato, 9, 'normal', 4.5)

  return { nomeArquivo, blob: doc.output('blob') }
}

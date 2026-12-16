// @vitest-environment node
import { PDFParse } from 'pdf-parse'
import { describe, expect, it } from 'vitest'
import { gerarArquivoPdfOrcamento } from './gerarPdfOrcamento'
import {
  montarModeloOrcamento,
  type EntradaModeloOrcamento,
} from './modeloOrcamento'

/**
 * Verificação real do PDF gerado: o arquivo é produzido com jsPDF e o
 * texto é extraído com pdf-parse (devDependency, só para testes), para
 * conferir que ele é selecionável e que os acentos do português, o
 * protocolo, os itens, os subtotais, o total e os avisos estão corretos.
 */

function entradaBase(
  ajustes: Partial<EntradaModeloOrcamento> = {},
): EntradaModeloOrcamento {
  return {
    id: 'ab12cd34-5678-4abc-8def-123456789abc',
    padaria: { nome: 'Pão da Vila', whatsapp: '51999998888' },
    emitidoEm: '2026-12-16T21:30:00Z',
    evento: {
      tipoEvento: 'aniversario',
      adultos: 20,
      criancas: 5,
      duracaoHoras: 3,
      comRefeicao: false,
    },
    itens: [
      { nome: 'Coxinha de frango', categoria: 'salgado', quantidade: 1.5, valorUnitario: 90 },
      { nome: 'Bolinha de queijo', categoria: 'salgado', quantidade: 1.5, valorUnitario: 100 },
      { nome: 'Brigadeiro', categoria: 'doce', quantidade: 1, valorUnitario: 80 },
      { nome: 'Bolo de chocolate', categoria: 'bolo', quantidade: 2, valorUnitario: 120 },
      { nome: 'Refrigerante 2 L', categoria: 'bebida', quantidade: 6, valorUnitario: 14 },
    ],
    cliente: { nome: 'Maria da Conceição', contato: '(51) 98888-7777' },
    ...ajustes,
  }
}

async function extrairTexto(blob: Blob): Promise<string> {
  const dados = new Uint8Array(await blob.arrayBuffer())
  const parser = new PDFParse({ data: dados })
  try {
    const resultado = await parser.getText()
    return resultado.text.replace(/\s+/g, ' ')
  } finally {
    await parser.destroy()
  }
}

describe('gerarArquivoPdfOrcamento', () => {
  it('gera PDF com texto selecionável, acentos e conteúdo completo', async () => {
    const modelo = montarModeloOrcamento(entradaBase())
    const { nomeArquivo, blob } = await gerarArquivoPdfOrcamento(modelo)

    expect(nomeArquivo).toBe('Orcamento-AB12CD34-PaoDaVila.pdf')
    expect(blob.type).toBe('application/pdf')
    expect(blob.size).toBeGreaterThan(1000)

    const texto = await extrairTexto(blob)
    // Cabeçalho, título, protocolo e emissão (America/Sao_Paulo).
    expect(texto).toContain('Pão da Vila')
    expect(texto).toContain('WhatsApp: (51) 99999-8888')
    expect(texto).toContain('Orçamento AB12CD34')
    expect(texto).toContain('Emitido em 16/12/2026 às 18:30')
    // Resumo do evento e cliente.
    expect(texto).toContain('Resumo do evento')
    expect(texto).toContain('Aniversário')
    expect(texto).toContain('20 adultos')
    expect(texto).toContain('5 crianças')
    expect(texto).toContain('sem refeição')
    expect(texto).toContain('Maria da Conceição')
    // Tabela agrupada, subtotais e total (285 + 80 + 240 + 84 = 689).
    expect(texto).toContain('Salgados')
    expect(texto).toContain('Coxinha de frango')
    expect(texto).toContain('1,5')
    expect(texto).toMatch(/R\$ 135,00/)
    expect(texto).toContain('Subtotal de Salgados')
    expect(texto).toMatch(/R\$ 285,00/)
    expect(texto).toContain('Subtotal de Bebidas')
    expect(texto).toContain('Total geral')
    expect(texto).toMatch(/R\$ 689,00/)
    // Avisos do rodapé.
    expect(texto).toContain(
      'Valores estimados com base na quantidade de convidados. A padaria confirma o preço final.',
    )
    expect(texto).toContain('Este orçamento não é um contrato.')
  })

  it('omite cliente e WhatsApp quando o modelo não os traz', async () => {
    const modelo = montarModeloOrcamento(
      entradaBase({
        padaria: { nome: 'Padaria Simples' },
        cliente: null,
      }),
    )
    const { blob } = await gerarArquivoPdfOrcamento(modelo)
    const texto = await extrairTexto(blob)
    expect(texto).not.toContain('WhatsApp:')
    expect(texto).not.toContain('Maria da Conceição')
    expect(texto).toContain('Total geral')
  })

  it('funciona com 50 itens e nomes longos, repetindo o cabeçalho da tabela', async () => {
    const itens = Array.from({ length: 50 }, (_, indice) => ({
      nome: `Produto artesanal de confeitaria número ${indice + 1} com recheio especial de chocolate belga e cobertura`,
      categoria: ['salgado', 'doce', 'bolo', 'bebida'][indice % 4],
      quantidade: 1,
      valorUnitario: 10,
    }))
    const modelo = montarModeloOrcamento(entradaBase({ itens }))
    const { blob } = await gerarArquivoPdfOrcamento(modelo)
    const texto = await extrairTexto(blob)

    expect(texto).toContain('número 1')
    expect(texto).toContain('número 50')
    expect(texto).toContain('Total geral')
    expect(texto).toMatch(/R\$ 500,00/)
    // Cabeçalho da tabela repetido em mais de uma página.
    const cabecalhos = texto.match(/Valor unitário/g) ?? []
    expect(cabecalhos.length).toBeGreaterThan(1)
  })
})

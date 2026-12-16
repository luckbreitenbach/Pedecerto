import { describe, expect, it } from 'vitest'
import { gerarNomeArquivoOrcamento } from './nomeArquivoOrcamento'

describe('gerarNomeArquivoOrcamento', () => {
  it('monta Orcamento-PROTOCOLO-NomeDaPadaria', () => {
    expect(gerarNomeArquivoOrcamento('AB12CD34', 'Padaria Central')).toBe(
      'Orcamento-AB12CD34-PadariaCentral',
    )
  })

  it('remove acentos do nome da padaria', () => {
    expect(gerarNomeArquivoOrcamento('AB12CD34', 'Pão da Vila')).toBe(
      'Orcamento-AB12CD34-PaoDaVila',
    )
    expect(
      gerarNomeArquivoOrcamento('AB12CD34', 'Açaí & Cia. Confeitaria'),
    ).toBe('Orcamento-AB12CD34-AcaiCiaConfeitaria')
  })

  it('remove espaços e símbolos e normaliza maiúsculas', () => {
    expect(
      gerarNomeArquivoOrcamento('ab12cd34', '  PADARIA   DO ZÉ!! (matriz) '),
    ).toBe('Orcamento-AB12CD34-PadariaDoZeMatriz')
  })

  it('limpa o protocolo e limita a 8 caracteres', () => {
    expect(gerarNomeArquivoOrcamento('ab12-cd34-ef56', 'Central')).toBe(
      'Orcamento-AB12CD34-Central',
    )
  })

  it('limita o tamanho total do nome', () => {
    const nome = gerarNomeArquivoOrcamento(
      'AB12CD34',
      'Padaria e Confeitaria Artesanal da Família Souza de Três Irmãos',
    )
    expect(nome.length).toBeLessThanOrEqual(60)
    expect(nome.startsWith('Orcamento-AB12CD34-')).toBe(true)
    expect(nome).not.toMatch(/[^a-zA-Z0-9-]/)
  })

  it('omite partes vazias sem deixar hífen sobrando', () => {
    expect(gerarNomeArquivoOrcamento('AB12CD34', '!!!')).toBe(
      'Orcamento-AB12CD34',
    )
    expect(gerarNomeArquivoOrcamento('', 'Padaria Central')).toBe(
      'Orcamento-PadariaCentral',
    )
    expect(gerarNomeArquivoOrcamento('', '')).toBe('Orcamento')
  })

  it('mantém números do nome da padaria', () => {
    expect(gerarNomeArquivoOrcamento('AB12CD34', 'Padaria 24 Horas')).toBe(
      'Orcamento-AB12CD34-Padaria24Horas',
    )
  })
})

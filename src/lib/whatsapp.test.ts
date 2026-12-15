import { describe, expect, it } from 'vitest'
import {
  ehTelefone,
  montarLinkWhatsApp,
  montarMensagemParaCliente,
  montarMensagemParaPadaria,
  NOME_DO_APP,
  normalizarTelefoneBR,
} from './whatsapp'

describe('normalizarTelefoneBR', () => {
  it.each([
    ['(51) 99999-9999', '5551999999999', 'celular'],
    ['51 99999-9999', '5551999999999', 'celular'],
    ['+55 51 99999-9999', '5551999999999', 'celular'],
    ['051999999999', '5551999999999', 'celular'],
  ])('normaliza %s', (entrada, numero, tipo) => {
    expect(normalizarTelefoneBR(entrada)).toEqual({ numero, tipo })
  })

  it('marca fixo e mantém o telefone internacional', () => {
    expect(normalizarTelefoneBR('(51) 3333-4444')).toEqual({
      numero: '555133334444',
      tipo: 'fixo',
    })
  })

  it.each([
    '',
    'texto',
    'telefone abc',
    '(51) 123',
    '(10) 99999-9999',
    '(51) 89999-9999',
    '(51) 9999-9999',
    '11111111111',
    '00000000000',
  ])('rejeita entrada inválida %s', (entrada) => {
    expect(normalizarTelefoneBR(entrada)).toBeNull()
  })

  it('decide se o contato é WhatsApp', () => {
    expect(ehTelefone('(51) 99999-9999')).toBe(true)
    expect(ehTelefone('(51) 3333-4444')).toBe(false)
  })
})

describe('montarLinkWhatsApp', () => {
  it('codifica acentos, quebras de linha, & e #', () => {
    const link = montarLinkWhatsApp(
      '5551999999999',
      'Olá!\nCafé & chá #1',
    )
    expect(link).toBe(
      'https://wa.me/5551999999999?text=Ol%C3%A1!%0ACaf%C3%A9%20%26%20ch%C3%A1%20%231',
    )
  })
})

describe('montarMensagemParaPadaria', () => {
  const dados = {
    protocolo: 'AB12CD34',
    tipoEvento: 'Aniversário',
    adultos: 20,
    criancas: 0,
    duracaoHoras: 3,
    comRefeicao: false,
    itens: [
      { nome: 'Salgados', unidade: 'cento', quantidade: 4, valor: 360 },
      { nome: 'Doces', unidade: 'cento', quantidade: 1.5, preco: 110 },
    ],
    total: 525,
    nome: 'Maria',
    contato: '(51) 99999-9999',
  }

  it('usa o formato solicitado, moeda e quantidade pt-BR', () => {
    const mensagem = montarMensagemParaPadaria(dados)
    expect(mensagem).toContain(`Olá! Fiz um orçamento pelo [${NOME_DO_APP}] (protocolo AB12CD34).`)
    expect(mensagem).toContain('Evento: Aniversário, 20 adultos e 0 crianças, 3 h, sem refeição.')
    expect(mensagem).toContain('• Salgados (cento): 4 = R$ 360,00')
    expect(mensagem).toContain('• Doces (cento): 1,5 = R$ 165,00')
    expect(mensagem).toContain('Total estimado: R$ 525,00')
    expect(mensagem).toContain('Contato: (51) 99999-9999')
  })

  it('omite crianças e duração quando não existirem', () => {
    const mensagem = montarMensagemParaPadaria({
      protocolo: 'AB12CD34',
      tipoEvento: 'Aniversário',
      adultos: 20,
      itens: [],
      nome: 'Maria',
      contato: '(51) 99999-9999',
    })
    expect(mensagem).toContain('Evento: Aniversário, 20 adultos, sem refeição.')
    expect(mensagem).not.toContain('crianças')
    expect(mensagem).not.toContain(' h')
  })

  it('trunca acima de 1400 caracteres e informa quantos itens restam', () => {
    const itens = Array.from({ length: 100 }, (_, indice) => ({
      nome: `Item ${indice + 1} ${'muito longo '.repeat(12)}`,
      unidade: 'cento',
      quantidade: 1,
      valor: 100,
    }))
    const mensagem = montarMensagemParaPadaria({
      ...dados,
      itens,
    })
    expect(mensagem.length).toBeLessThanOrEqual(1400)
    expect(mensagem).toContain('... e mais ')
    expect(mensagem).toContain('itens (veja o pedido completo no sistema)')
  })
})

describe('montarMensagemParaCliente', () => {
  it('monta a mensagem curta e educada', () => {
    expect(montarMensagemParaCliente({
      nome: 'Maria',
      padaria: 'Padaria Central',
      protocolo: 'AB12CD34',
      tipoEvento: 'Aniversário',
      adultos: 20,
    })).toBe(
      'Olá, Maria! Aqui é da Padaria Central. Recebi seu pedido (protocolo AB12CD34) para Aniversário com 20 adultos. Posso confirmar os itens e o valor com você?',
    )
  })
})

import { describe, expect, it } from 'vitest'
import {
  rotularTipoEvento,
  rotulosCategoria,
  rotulosTipoEvento,
} from './rotulos'

describe('rótulos', () => {
  it('fornece nomes amigáveis para tipos de evento e categorias', () => {
    expect(rotulosTipoEvento).toEqual({
      aniversario: 'Aniversário',
      casamento: 'Casamento',
      reuniao: 'Reunião ou coffee break',
      festa_infantil: 'Festa infantil',
    })
    expect(rotulosCategoria).toEqual({
      salgado: 'Salgados',
      doce: 'Doces',
      bolo: 'Bolos e tortas',
      bebida: 'Bebidas',
    })
    expect(rotularTipoEvento('aniversario')).toBe('Aniversário')
    expect(rotularTipoEvento('casamento')).toBe('Casamento')
    expect(rotularTipoEvento('reuniao')).toBe('Reunião ou coffee break')
    expect(rotularTipoEvento('festa_infantil')).toBe('Festa infantil')
  })

  it('capitaliza a primeira letra de tipos de evento desconhecidos', () => {
    expect(rotularTipoEvento('workshop')).toBe('Workshop')
    expect(rotularTipoEvento('Aniversário')).toBe('Aniversário')
  })
})

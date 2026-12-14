import type { Categoria } from './database.types'

export const rotulosTipoEvento: Readonly<Record<string, string>> = {
  aniversario: 'Aniversário',
  casamento: 'Casamento',
  reuniao: 'Reunião ou coffee break',
  festa_infantil: 'Festa infantil',
}

export const rotulosCategoria: Readonly<Record<Categoria, string>> = {
  salgado: 'Salgados',
  doce: 'Doces',
  bolo: 'Bolos e tortas',
  bebida: 'Bebidas',
}

export function rotularTipoEvento(tipoEvento: string, rotulo?: string | null): string {
  if (rotulo?.trim()) return rotulo.trim()
  return (
    rotulosTipoEvento[tipoEvento] ??
    tipoEvento.charAt(0).toLocaleUpperCase('pt-BR') + tipoEvento.slice(1)
  )
}

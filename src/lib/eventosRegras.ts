export type FatoresCategoria = {
  categoria: 'salgado' | 'doce' | 'bolo' | 'bebida'
  fator_adulto_sem_refeicao: number
  fator_adulto_com_refeicao: number
}

export function normalizarNomeEvento(
  nome: string,
  tiposExistentes: readonly string[] = [],
): string {
  const base = nome
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .replace(/_+/g, '_')

  const normalizado = base || 'evento'
  const existentes = new Set(tiposExistentes)
  if (!existentes.has(normalizado)) return normalizado

  let numero = 2
  while (existentes.has(`${normalizado}_${numero}`)) numero += 1
  return `${normalizado}_${numero}`
}

export function duplicarRegrasEvento(
  regrasOrigem: readonly FatoresCategoria[],
  novoTipoEvento: string,
  novoRotulo: string,
): Array<FatoresCategoria & { tipo_evento: string; rotulo: string }> {
  const categorias: FatoresCategoria['categoria'][] = [
    'salgado',
    'doce',
    'bolo',
    'bebida',
  ]

  return categorias.map((categoria) => {
    const origem = regrasOrigem.find((regra) => regra.categoria === categoria)
    return {
      categoria,
      tipo_evento: novoTipoEvento,
      rotulo: novoRotulo,
      fator_adulto_sem_refeicao: origem?.fator_adulto_sem_refeicao ?? 0,
      fator_adulto_com_refeicao: origem?.fator_adulto_com_refeicao ?? 0,
    }
  })
}

export function podeExcluirEventos(
  quantidadeEventos: number,
): boolean {
  return quantidadeEventos > 1
}

export function construirLinhasUpsertEvento(
  padariaId: string,
  tipoEvento: string,
  rotulo: string,
  fatores: readonly FatoresCategoria[],
): Array<FatoresCategoria & {
  padaria_id: string
  tipo_evento: string
  rotulo: string
}> {
  const categorias: FatoresCategoria['categoria'][] = [
    'salgado',
    'doce',
    'bolo',
    'bebida',
  ]
  return categorias.map((categoria) => {
    const fator = fatores.find((item) => item.categoria === categoria)
    return {
      padaria_id: padariaId,
      tipo_evento: tipoEvento,
      rotulo,
      categoria,
      fator_adulto_sem_refeicao: fator?.fator_adulto_sem_refeicao ?? 0,
      fator_adulto_com_refeicao: fator?.fator_adulto_com_refeicao ?? 0,
    }
  })
}

export function filtrosExclusaoEvento(
  padariaId: string,
  tipoEvento: string,
): { padaria_id: string; tipo_evento: string } {
  return { padaria_id: padariaId, tipo_evento: tipoEvento }
}

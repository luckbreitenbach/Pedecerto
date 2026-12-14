import { describe, expect, it } from 'vitest'
import {
  duplicarRegrasEvento,
  normalizarNomeEvento,
  podeExcluirEventos,
} from './eventosRegras'

describe('gestão de eventos das regras', () => {
  it('normaliza acentos, espaços e símbolos', () => {
    expect(normalizarNomeEvento('  Churrasco Corporativo!  ')).toBe(
      'churrasco_corporativo',
    )
    expect(normalizarNomeEvento('Festa@#$Infantil')).toBe('festa_infantil')
  })

  it('evita colisões entre tipos normalizados', () => {
    expect(normalizarNomeEvento('Churrasco', ['churrasco'])).toBe('churrasco_2')
    expect(
      normalizarNomeEvento('Churrasco', ['churrasco', 'churrasco_2']),
    ).toBe('churrasco_3')
  })

  it('duplica os oito fatores nas quatro categorias', () => {
    const origem = [
      { categoria: 'salgado' as const, fator_adulto_sem_refeicao: 18, fator_adulto_com_refeicao: 12 },
      { categoria: 'doce' as const, fator_adulto_sem_refeicao: 6, fator_adulto_com_refeicao: 4 },
      { categoria: 'bolo' as const, fator_adulto_sem_refeicao: 1, fator_adulto_com_refeicao: 1 },
      { categoria: 'bebida' as const, fator_adulto_sem_refeicao: 2, fator_adulto_com_refeicao: 1 },
    ]

    const copia = duplicarRegrasEvento(origem, 'churrasco', 'Churrasco')

    expect(copia).toHaveLength(4)
    expect(copia.map((regra) => regra.fator_adulto_sem_refeicao)).toEqual([18, 6, 1, 2])
    expect(copia.map((regra) => regra.fator_adulto_com_refeicao)).toEqual([12, 4, 1, 1])
  })

  it('impede excluir o último evento', () => {
    expect(podeExcluirEventos(1)).toBe(false)
    expect(podeExcluirEventos(2)).toBe(true)
  })
})

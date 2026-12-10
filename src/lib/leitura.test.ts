import { describe, expect, it } from 'vitest'
import type { ResultadoCalculo } from './calculo'
import { montarTextoLeitura } from './leitura'

describe('montarTextoLeitura', () => {
  it('forma frases naturais com categorias, quantidades decimais e reais no plural correto', () => {
    const resultado: ResultadoCalculo = {
      itens: [
        {
          produto: {
            id: 'coxinha',
            nome: 'Coxinha',
            categoria: 'salgado',
            rendimento: 100,
            passo: 0.5,
            preco: 90,
            ativo: true,
          },
          quantidade: 4,
          subtotal: 360,
        },
        {
          produto: {
            id: 'brigadeiro',
            nome: 'Brigadeiro',
            categoria: 'doce',
            rendimento: 100,
            passo: 0.5,
            preco: 1,
            ativo: true,
          },
          quantidade: 1.5,
          subtotal: 1.5,
        },
      ],
      total: 361.5,
    }

    expect(
      montarTextoLeitura(resultado, {
        tipoEvento: 'Aniversário',
        adultos: 20,
        criancas: 0,
        duracaoHoras: 3,
        comRefeicao: false,
      }),
    ).toBe(
      'Evento Aniversário. 20 adultos e 0 crianças, total de 20 convidados. Duração de 3 horas. Sem refeição. Salgados: Coxinha, 4 centos, subtotal 360 reais. Subtotal de Salgados: 360 reais. Doces: Brigadeiro, 1,5 centos, subtotal 1 real e 50 centavos. Subtotal de Doces: 1 real e 50 centavos. Total geral: 361 reais e 50 centavos. Custo médio por convidado: 18 reais e 8 centavos.',
    )
  })
})

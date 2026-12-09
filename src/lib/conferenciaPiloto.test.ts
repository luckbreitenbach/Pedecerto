import { describe, expect, it } from 'vitest'
import { calcular, type ProdutoCalculo, type RegraConsumo } from './calculo'

type RegraPiloto = RegraConsumo & {
  tipoEvento: string
}

type ProdutoPiloto = ProdutoCalculo & {
  mlPorUnidade?: number
}

const produtos: ProdutoPiloto[] = [
  {
    id: 'bolinha-de-queijo',
    nome: 'Bolinha de queijo',
    categoria: 'salgado',
    rendimento: 100,
    passo: 0.5,
    preco: 100,
    ativo: true,
  },
  {
    id: 'coxinha',
    nome: 'Coxinha',
    categoria: 'salgado',
    rendimento: 100,
    passo: 0.5,
    preco: 90,
    ativo: true,
  },
  {
    id: 'beijinho',
    nome: 'Beijinho',
    categoria: 'doce',
    rendimento: 100,
    passo: 0.5,
    preco: 100,
    ativo: true,
  },
  {
    id: 'brigadeiro',
    nome: 'Brigadeiro',
    categoria: 'doce',
    rendimento: 100,
    passo: 0.5,
    preco: 110,
    ativo: true,
  },
  {
    id: 'bolo-de-chocolate',
    nome: 'Bolo de chocolate',
    categoria: 'bolo',
    rendimento: 10,
    passo: 1,
    preco: 130,
    ativo: true,
  },
  {
    id: 'agua-1-5l',
    nome: 'Água 1,5L',
    categoria: 'bebida',
    rendimento: 3,
    passo: 1,
    preco: 6,
    ativo: true,
    mlPorUnidade: 1500,
  },
]

const regras: RegraPiloto[] = [
  {
    tipoEvento: 'casamento',
    categoria: 'salgado',
    fator_adulto_sem_refeicao: 12,
    fator_adulto_com_refeicao: 5,
  },
  {
    tipoEvento: 'casamento',
    categoria: 'doce',
    fator_adulto_sem_refeicao: 6,
    fator_adulto_com_refeicao: 4,
  },
  {
    tipoEvento: 'casamento',
    categoria: 'bolo',
    fator_adulto_sem_refeicao: 1,
    fator_adulto_com_refeicao: 1,
  },
  {
    tipoEvento: 'casamento',
    categoria: 'bebida',
    fator_adulto_sem_refeicao: 2,
    fator_adulto_com_refeicao: 2,
  },
  {
    tipoEvento: 'reuniao',
    categoria: 'salgado',
    fator_adulto_sem_refeicao: 6,
    fator_adulto_com_refeicao: 3,
  },
  {
    tipoEvento: 'reuniao',
    categoria: 'doce',
    fator_adulto_sem_refeicao: 2,
    fator_adulto_com_refeicao: 1,
  },
  {
    tipoEvento: 'reuniao',
    categoria: 'bolo',
    fator_adulto_sem_refeicao: 0.5,
    fator_adulto_com_refeicao: 0.5,
  },
  {
    tipoEvento: 'reuniao',
    categoria: 'bebida',
    fator_adulto_sem_refeicao: 2,
    fator_adulto_com_refeicao: 2,
  },
  {
    tipoEvento: 'festa_infantil',
    categoria: 'salgado',
    fator_adulto_sem_refeicao: 15,
    fator_adulto_com_refeicao: 6,
  },
  {
    tipoEvento: 'festa_infantil',
    categoria: 'doce',
    fator_adulto_sem_refeicao: 6,
    fator_adulto_com_refeicao: 4,
  },
  {
    tipoEvento: 'festa_infantil',
    categoria: 'bolo',
    fator_adulto_sem_refeicao: 1,
    fator_adulto_com_refeicao: 1,
  },
  {
    tipoEvento: 'festa_infantil',
    categoria: 'bebida',
    fator_adulto_sem_refeicao: 2,
    fator_adulto_com_refeicao: 2,
  },
]

const cenarios = [
  {
    id: 'A',
    evento: 'aniversario',
    adultos: 20,
    criancas: 0,
    comRefeicao: false,
    duracaoHoras: 3,
  },
  {
    id: 'B',
    evento: 'aniversario',
    adultos: 15,
    criancas: 10,
    comRefeicao: true,
    duracaoHoras: 4,
  },
  {
    id: 'C',
    evento: 'casamento',
    adultos: 100,
    criancas: 0,
    comRefeicao: false,
    duracaoHoras: 5,
  },
  {
    id: 'D',
    evento: 'reuniao',
    adultos: 12,
    criancas: 0,
    comRefeicao: false,
    duracaoHoras: 2,
  },
  {
    id: 'E',
    evento: 'festa_infantil',
    adultos: 10,
    criancas: 20,
    comRefeicao: false,
    duracaoHoras: 3,
  },
] as const

const faixasPlausiveis = {
  salgado: { minimo: 6, maximo: 25, unidade: 'unidades/pessoa' },
  doce: { minimo: 2, maximo: 8, unidade: 'unidades/pessoa' },
  bolo: { minimo: 50, maximo: 150, unidade: 'g/pessoa' },
  bebida: { minimo: 300, maximo: 1200, unidade: 'ml/pessoa' },
} as const

const gramasPorFatiaDeBolo = 100

describe('conferência do cálculo completo da padaria piloto', () => {
  it('imprime itens, totais, consumo equivalente e avisos sem alterar as regras', () => {
    const linhasItens: Record<string, string | number>[] = []
    const linhasCenarios: Record<string, string | number>[] = []
    const avisos: string[] = []
    const pendencias: string[] = [
      'O catálogo não registra o peso do bolo; o relatório estima 100 g por fatia (rendimento 10), a validar com a padaria.',
    ]

    console.log(
      'Produtos selecionados: bolinha de queijo, coxinha, beijinho, brigadeiro, bolo de chocolate e água 1,5L.',
    )
    console.log(
      'Conversões informativas: rendimento de bolo tratado como fatias de 100 g (peso não cadastrado); água calculada pelo volume de 1,5 L no nome do produto.',
    )

    for (const cenario of cenarios) {
      const regrasDoEvento = regras.filter(
        (regra) => regra.tipoEvento === cenario.evento,
      )
      const pessoasEquivalentes =
        cenario.adultos + cenario.criancas * 0.6

      if (regrasDoEvento.length === 0) {
        const aviso = `Cenário ${cenario.id}: não calculável; não há regras de consumo de aniversário na migração da padaria piloto.`
        avisos.push(aviso)
        linhasCenarios.push({
          cenário: cenario.id,
          evento: cenario.evento,
          pessoas_equivalentes: pessoasEquivalentes,
          total: '—',
          salgado_un_pessoa: '—',
          doce_un_pessoa: '—',
          bolo_g_pessoa: '—',
          bebida_ml_pessoa: '—',
          status: 'SEM REGRAS',
        })
        continue
      }

      const resultado = calcular(
        {
          adultos: cenario.adultos,
          criancas: cenario.criancas,
          comRefeicao: cenario.comRefeicao,
          duracaoHoras: cenario.duracaoHoras,
        },
        regrasDoEvento,
        produtos,
      )
      const consumoPorCategoria = {
        salgado:
          resultado.itens
            .filter((item) => item.produto.categoria === 'salgado')
            .reduce(
              (total, item) => total + item.quantidade * item.produto.rendimento,
              0,
            ) / pessoasEquivalentes,
        doce:
          resultado.itens
            .filter((item) => item.produto.categoria === 'doce')
            .reduce(
              (total, item) => total + item.quantidade * item.produto.rendimento,
              0,
            ) / pessoasEquivalentes,
        bolo:
          (resultado.itens
            .filter((item) => item.produto.categoria === 'bolo')
            .reduce(
              (total, item) => total + item.quantidade * item.produto.rendimento,
              0,
            ) *
            gramasPorFatiaDeBolo) /
          pessoasEquivalentes,
        bebida:
          resultado.itens
            .filter((item) => item.produto.categoria === 'bebida')
            .reduce((total, item) => {
              const produto = produtos.find(
                (atual) => atual.id === item.produto.id,
              )
              return total + item.quantidade * (produto?.mlPorUnidade ?? 0)
            }, 0) / pessoasEquivalentes,
      }

      for (const item of resultado.itens) {
        linhasItens.push({
          cenário: cenario.id,
          evento: cenario.evento,
          produto: item.produto.nome,
          quantidade: item.quantidade,
          unidade: item.produto.rendimento >= 100 ? 'centenas' : 'unidades',
          subtotal: item.subtotal,
        })
      }

      for (const categoria of ['salgado', 'doce', 'bolo', 'bebida'] as const) {
        const valor = consumoPorCategoria[categoria]
        const faixa = faixasPlausiveis[categoria]
        if (valor < faixa.minimo || valor > faixa.maximo) {
          avisos.push(
            `Cenário ${cenario.id}: ${categoria} = ${valor.toFixed(2)} ${faixa.unidade}, fora da faixa ${faixa.minimo}–${faixa.maximo}.`,
          )
        }
      }

      linhasCenarios.push({
        cenário: cenario.id,
        evento: cenario.evento,
        pessoas_equivalentes: pessoasEquivalentes,
        total: resultado.total,
        salgado_un_pessoa: consumoPorCategoria.salgado,
        doce_un_pessoa: consumoPorCategoria.doce,
        bolo_g_pessoa: consumoPorCategoria.bolo,
        bebida_ml_pessoa: consumoPorCategoria.bebida,
        status: 'calculado',
      })
    }

    console.log('\nQuantidade e subtotal por produto:')
    console.table(linhasItens)
    console.log('\nTotais e consumo por pessoa equivalente:')
    console.table(linhasCenarios)
    console.log('\nAvisos:')
    console.table([
      ...avisos.map((descricao) => ({ tipo: 'AVISO', descricao })),
      ...pendencias.map((descricao) => ({ tipo: 'PENDÊNCIA', descricao })),
    ])

    expect(linhasCenarios).toHaveLength(5)
    expect(linhasCenarios.filter((linha) => linha.status === 'SEM REGRAS')).toHaveLength(2)
    expect(linhasItens).toHaveLength(18)
    expect(avisos.some((aviso) => aviso.includes('não há regras'))).toBe(true)
    expect(linhasCenarios.slice(2).map((linha) => linha.total)).toEqual([
      5808,
      372,
      1076,
    ])
    expect(linhasCenarios[2]).toMatchObject({
      salgado_un_pessoa: 20,
      doce_un_pessoa: 10,
      bolo_g_pessoa: 170,
      bebida_ml_pessoa: 1620,
    })
    expect(pendencias).toHaveLength(1)
  })
})

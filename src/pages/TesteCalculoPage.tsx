import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  calcular,
  type ProdutoCalculo,
  type RegraConsumo,
  type ResultadoCalculo,
} from '../lib/calculo'

const produtosTeste: ProdutoCalculo[] = [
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
    id: 'brigadeiro',
    nome: 'Brigadeiro',
    categoria: 'doce',
    rendimento: 100,
    passo: 0.5,
    preco: 110,
    ativo: true,
  },
  {
    id: 'bolo',
    nome: 'Bolo de festa',
    categoria: 'bolo',
    rendimento: 10,
    passo: 1,
    preco: 95,
    ativo: true,
  },
  {
    id: 'refrigerante',
    nome: 'Refrigerante',
    categoria: 'bebida',
    rendimento: 4,
    passo: 1,
    preco: 12,
    ativo: true,
  },
]

type RegraTeste = RegraConsumo & { tipo_evento: string }

const regrasTeste: RegraTeste[] = [
  {
    tipo_evento: 'Aniversário',
    categoria: 'salgado',
    fator_adulto_sem_refeicao: 18,
    fator_adulto_com_refeicao: 7,
  },
  {
    tipo_evento: 'Aniversário',
    categoria: 'doce',
    fator_adulto_sem_refeicao: 5,
    fator_adulto_com_refeicao: 3,
  },
  {
    tipo_evento: 'Aniversário',
    categoria: 'bolo',
    fator_adulto_sem_refeicao: 1,
    fator_adulto_com_refeicao: 1,
  },
  {
    tipo_evento: 'Aniversário',
    categoria: 'bebida',
    fator_adulto_sem_refeicao: 1,
    fator_adulto_com_refeicao: 1,
  },
  {
    tipo_evento: 'Casamento',
    categoria: 'salgado',
    fator_adulto_sem_refeicao: 15,
    fator_adulto_com_refeicao: 6,
  },
  {
    tipo_evento: 'Casamento',
    categoria: 'doce',
    fator_adulto_sem_refeicao: 4,
    fator_adulto_com_refeicao: 2,
  },
  {
    tipo_evento: 'Casamento',
    categoria: 'bolo',
    fator_adulto_sem_refeicao: 1.2,
    fator_adulto_com_refeicao: 1.2,
  },
  {
    tipo_evento: 'Casamento',
    categoria: 'bebida',
    fator_adulto_sem_refeicao: 1.5,
    fator_adulto_com_refeicao: 1.5,
  },
]

const tiposEvento = [...new Set(regrasTeste.map((regra) => regra.tipo_evento))]
const classesCampo =
  'mt-2 min-h-12 w-full rounded-xl border border-slate-600 bg-[#0F172A] px-4 py-3 text-base text-slate-100 outline-none focus:border-[#38BDF8] focus:ring-2 focus:ring-[#38BDF8]/30'
const formatarMoeda = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
})
const formatarQuantidade = new Intl.NumberFormat('pt-BR', {
  maximumFractionDigits: 2,
})

export function TesteCalculoPage() {
  const [tipoEvento, setTipoEvento] = useState(tiposEvento[0])
  const [duracaoHoras, setDuracaoHoras] = useState('3')
  const [adultos, setAdultos] = useState('20')
  const [criancas, setCriancas] = useState('0')
  const [comRefeicao, setComRefeicao] = useState(false)
  const [resultado, setResultado] = useState<ResultadoCalculo | null>(null)
  const [erro, setErro] = useState('')

  function calcularOrcamento() {
    const numeroAdultos = Number(adultos)
    const numeroCriancas = Number(criancas)
    const numeroHoras = Number(duracaoHoras)

    if (
      !tiposEvento.includes(tipoEvento) ||
      adultos.trim() === '' ||
      criancas.trim() === '' ||
      duracaoHoras.trim() === '' ||
      !Number.isInteger(numeroAdultos) ||
      !Number.isInteger(numeroCriancas) ||
      numeroAdultos < 0 ||
      numeroCriancas < 0 ||
      numeroAdultos + numeroCriancas < 1 ||
      !Number.isFinite(numeroHoras) ||
      numeroHoras < 1 ||
      numeroHoras > 12
    ) {
      setErro('Informe um evento, uma duração de 1 a 12 horas e pelo menos 1 convidado.')
      setResultado(null)
      return
    }

    setErro('')
    setResultado(
      calcular(
        {
          adultos: numeroAdultos,
          criancas: numeroCriancas,
          comRefeicao,
          duracaoHoras: numeroHoras,
        },
        regrasTeste.filter((regra) => regra.tipo_evento === tipoEvento),
        produtosTeste,
      ),
    )
  }

  function limparResultado() {
    setResultado(null)
    setErro('')
  }

  return (
    <section className="mx-auto max-w-2xl">
      <Link
        to="/"
        className="inline-flex min-h-11 items-center text-sm font-semibold text-[#38BDF8] hover:underline"
      >
        ← Início
      </Link>

      <header className="mb-6 mt-6">
        <p className="text-sm font-semibold uppercase tracking-wide text-[#38BDF8]">
          Ambiente de teste · dados fictícios
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
          Padaria Fantasia
        </h1>
        <p className="mt-3 text-slate-300">
          Teste o motor de cálculo sem consultar nem salvar dados no sistema.
        </p>
      </header>

      <form
        className="space-y-6 rounded-2xl border border-slate-700 bg-[#1E293B] p-5 shadow-xl sm:p-8"
        onSubmit={(evento) => {
          evento.preventDefault()
          calcularOrcamento()
        }}
      >
        <div>
          <label
            htmlFor="tipo-evento-teste"
            className="block text-sm font-medium text-slate-200"
          >
            Tipo de evento
          </label>
          <select
            id="tipo-evento-teste"
            value={tipoEvento}
            onChange={(evento) => {
              setTipoEvento(evento.target.value)
              limparResultado()
            }}
            className={classesCampo}
          >
            {tiposEvento.map((tipo) => (
              <option key={tipo} value={tipo}>
                {tipo}
              </option>
            ))}
          </select>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label
              htmlFor="duracao-teste"
              className="block text-sm font-medium text-slate-200"
            >
              Duração em horas
            </label>
            <input
              id="duracao-teste"
              type="number"
              min="1"
              max="12"
              step="any"
              value={duracaoHoras}
              onChange={(evento) => {
                setDuracaoHoras(evento.target.value)
                limparResultado()
              }}
              className={classesCampo}
            />
          </div>
          <div>
            <label
              htmlFor="adultos-teste"
              className="block text-sm font-medium text-slate-200"
            >
              Número de adultos
            </label>
            <input
              id="adultos-teste"
              type="number"
              min="0"
              step="1"
              value={adultos}
              onChange={(evento) => {
                setAdultos(evento.target.value)
                limparResultado()
              }}
              className={classesCampo}
            />
          </div>
          <div>
            <label
              htmlFor="criancas-teste"
              className="block text-sm font-medium text-slate-200"
            >
              Número de crianças
            </label>
            <input
              id="criancas-teste"
              type="number"
              min="0"
              step="1"
              value={criancas}
              onChange={(evento) => {
                setCriancas(evento.target.value)
                limparResultado()
              }}
              className={classesCampo}
            />
          </div>
        </div>

        <fieldset>
          <legend className="text-sm font-medium text-slate-200">
            Haverá refeição?
          </legend>
          <div className="mt-3 flex gap-3">
            {[
              { label: 'Sim', valor: true },
              { label: 'Não', valor: false },
            ].map((opcao) => (
              <label
                key={opcao.label}
                className={`flex min-h-12 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border px-4 ${
                  comRefeicao === opcao.valor
                    ? 'border-[#38BDF8] bg-sky-400/10 text-[#38BDF8]'
                    : 'border-slate-600 text-slate-200'
                }`}
              >
                <input
                  type="radio"
                  name="refeicao-teste"
                  checked={comRefeicao === opcao.valor}
                  onChange={() => {
                    setComRefeicao(opcao.valor)
                    limparResultado()
                  }}
                  className="accent-[#38BDF8]"
                />
                {opcao.label}
              </label>
            ))}
          </div>
        </fieldset>

        {erro && (
          <p role="alert" className="text-sm text-red-300">
            {erro}
          </p>
        )}

        <button
          type="submit"
          className="min-h-12 w-full rounded-xl bg-[#38BDF8] px-6 font-bold text-slate-950 transition hover:bg-sky-300"
        >
          Testar cálculo
        </button>
      </form>

      {resultado && (
        <section
          aria-labelledby="resultado-teste"
          className="mt-6 rounded-2xl border border-slate-700 bg-[#1E293B] p-5 shadow-xl sm:p-8"
        >
          <h2 id="resultado-teste" className="text-xl font-semibold">
            Resultado do cálculo
          </h2>
          <div className="mt-5 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-slate-300">
                <tr>
                  <th scope="col" className="pb-3 pr-4 font-medium">
                    Produto
                  </th>
                  <th scope="col" className="pb-3 pr-4 text-right font-medium">
                    Quantidade
                  </th>
                  <th scope="col" className="pb-3 text-right font-medium">
                    Subtotal
                  </th>
                </tr>
              </thead>
              <tbody>
                {resultado.itens.map(({ produto, quantidade, subtotal }) => (
                  <tr key={produto.id} className="border-t border-slate-700">
                    <th scope="row" className="py-3 pr-4 font-medium">
                      {produto.nome}
                    </th>
                    <td className="py-3 pr-4 text-right">
                      {formatarQuantidade.format(quantidade)}
                    </td>
                    <td className="py-3 text-right">
                      {formatarMoeda.format(subtotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-5 border-t border-slate-700 pt-4 text-right text-lg font-bold">
            Total: {formatarMoeda.format(resultado.total)}
          </p>
        </section>
      )}
    </section>
  )
}

import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  buscarCatalogoPadaria,
  type PadariaCatalogo,
} from '../lib/padarias'
import {
  ajustarQuantidade,
  calcular,
  QUANTIDADE_MAXIMA,
  recalcularTotais,
  type ProdutoCalculo,
  type ResultadoCalculo,
} from '../lib/calculo'
import type { Categoria } from '../lib/database.types'

type Estado =
  | { status: 'carregando' }
  | { status: 'erro'; mensagem: string }
  | { status: 'nao-encontrada' }
  | { status: 'carregado'; catalogo: PadariaCatalogo }

type DadosFormulario = {
  tipo_evento: string
  duracao_horas: string
  adultos: string
  criancas: string
  com_refeicao: boolean
}

type CampoFormulario = keyof DadosFormulario
type ErrosFormulario = Partial<Record<CampoFormulario, string>>
type Etapa = 1 | 2 | 3

type Formulario = {
  dados: DadosFormulario
  etapa: Etapa
  erros: ErrosFormulario
}

const formularioInicial: Formulario = {
  dados: {
    tipo_evento: '',
    duracao_horas: '',
    adultos: '',
    criancas: '',
    com_refeicao: false,
  },
  etapa: 1,
  erros: {},
}

const classesCampo =
  'mt-2 min-h-12 w-full rounded-xl border border-slate-600 bg-[#0F172A] px-4 py-3 text-base text-slate-100 outline-none transition focus:border-[#38BDF8] focus:ring-2 focus:ring-[#38BDF8]/30'

const formatadorMoeda = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
})
const formatadorQuantidade = new Intl.NumberFormat('pt-BR', {
  maximumFractionDigits: 1,
})
const categoriasResultado: { categoria: Categoria; nome: string }[] = [
  { categoria: 'salgado', nome: 'Salgados' },
  { categoria: 'doce', nome: 'Doces' },
  { categoria: 'bolo', nome: 'Bolos e tortas' },
  { categoria: 'bebida', nome: 'Bebidas' },
]

function validarEtapaUm(
  dados: DadosFormulario,
  tiposEvento: string[],
): ErrosFormulario {
  const erros: ErrosFormulario = {}
  const duracao = Number(dados.duracao_horas)

  if (!tiposEvento.includes(dados.tipo_evento)) {
    erros.tipo_evento = 'Selecione o tipo de evento.'
  }
  if (
    dados.duracao_horas.trim() === '' ||
    !Number.isFinite(duracao) ||
    duracao < 1 ||
    duracao > 12
  ) {
    erros.duracao_horas = 'Informe uma duração entre 1 e 12 horas.'
  }

  return erros
}

function validarEtapaDois(dados: DadosFormulario): ErrosFormulario {
  const erros: ErrosFormulario = {}
  const adultos = Number(dados.adultos)
  const criancas = Number(dados.criancas)

  if (
    dados.adultos.trim() === '' ||
    !Number.isInteger(adultos) ||
    adultos < 0
  ) {
    erros.adultos = 'Informe um número inteiro maior ou igual a zero.'
  }
  if (
    dados.criancas.trim() === '' ||
    !Number.isInteger(criancas) ||
    criancas < 0
  ) {
    erros.criancas = 'Informe um número inteiro maior ou igual a zero.'
  }
  if (
    !erros.adultos &&
    !erros.criancas &&
    adultos + criancas < 1
  ) {
    erros.criancas = 'Informe pelo menos 1 convidado entre adultos e crianças.'
  }

  return erros
}

export function PadariaPage() {
  const { slug = '' } = useParams()
  return <ConteudoPadaria key={slug} slug={slug} />
}

function ConteudoPadaria({ slug }: { slug: string }) {
  const [estado, setEstado] = useState<Estado>({ status: 'carregando' })
  const [formulario, setFormulario] = useState<Formulario>(formularioInicial)
  const [resultado, setResultado] = useState<ResultadoCalculo | null>(null)
  const [sugestao, setSugestao] = useState<ResultadoCalculo | null>(null)

  useEffect(() => {
    let ativo = true

    buscarCatalogoPadaria(slug)
      .then((catalogo) => {
        if (!ativo) return
        setEstado(
          catalogo
            ? { status: 'carregado', catalogo }
            : { status: 'nao-encontrada' },
        )
      })
      .catch((erro: unknown) => {
        if (ativo) {
          setEstado({
            status: 'erro',
            mensagem:
              erro instanceof Error
                ? erro.message
                : 'Não foi possível carregar esta padaria. Tente novamente.',
          })
        }
      })

    return () => {
      ativo = false
    }
  }, [slug])

  const tiposEvento =
    estado.status === 'carregado'
      ? [...new Set(estado.catalogo.regras.map((regra) => regra.tipo_evento))]
      : []

  function atualizarCampo<K extends CampoFormulario>(
    campo: K,
    valor: DadosFormulario[K],
  ) {
    setFormulario((atual) => {
      const erros = { ...atual.erros }
      delete erros[campo]
      if (campo === 'adultos' || campo === 'criancas') {
        delete erros.adultos
        delete erros.criancas
      }

      return {
        ...atual,
        dados: { ...atual.dados, [campo]: valor },
        erros,
      }
    })
  }

  function continuar() {
    const erros =
      formulario.etapa === 1
        ? validarEtapaUm(formulario.dados, tiposEvento)
        : validarEtapaDois(formulario.dados)

    if (Object.keys(erros).length > 0) {
      setFormulario((atual) => ({ ...atual, erros }))
      return
    }

    setFormulario((atual) => ({
      ...atual,
      etapa: (atual.etapa + 1) as Etapa,
      erros: {},
    }))
  }

  function voltar() {
    setFormulario((atual) => ({
      ...atual,
      etapa: (atual.etapa - 1) as Etapa,
      erros: {},
    }))
  }

  function calcularOrcamento() {
    if (estado.status !== 'carregado') return

    const regras = estado.catalogo.regras.filter(
      (regra) => regra.tipo_evento === formulario.dados.tipo_evento,
    )
    const produtos: ProdutoCalculo[] = estado.catalogo.produtos
      .filter((produto) => produto.ativo)
      .map((produto) => ({
        id: produto.id,
        nome: produto.nome,
        categoria: produto.categoria,
        rendimento: produto.rendimento,
        passo: produto.passo,
        preco: produto.preco,
        ativo: produto.ativo,
      }))

    const novoResultado = calcular(
      {
        adultos: Number(formulario.dados.adultos),
        criancas: Number(formulario.dados.criancas),
        comRefeicao: formulario.dados.com_refeicao,
        duracaoHoras: Number(formulario.dados.duracao_horas),
      },
      regras,
      produtos,
    )
    setResultado(novoResultado)
    setSugestao(novoResultado)
  }

  function alterarQuantidade(produtoId: string, quantidade: number) {
    setResultado((atual) =>
      atual ? ajustarQuantidade(atual, produtoId, quantidade) : atual,
    )
  }

  function alterarPorPasso(produtoId: string, quantidade: number) {
    alterarQuantidade(produtoId, Math.round(quantidade * 1e10) / 1e10)
  }

  function restaurarSugestao() {
    if (sugestao) setResultado(recalcularTotais(sugestao.itens))
  }

  function refazerCalculo() {
    setResultado(null)
    setSugestao(null)
    setFormulario((atual) => ({ ...atual, etapa: 1, erros: {} }))
  }

  return (
    <section className="mx-auto max-w-2xl">
      <Link
        to="/"
        className="inline-flex min-h-11 items-center text-sm font-semibold text-[#38BDF8] hover:underline"
      >
        ← Início
      </Link>

      {estado.status === 'carregando' && (
        <p role="status" className="mt-8 text-slate-300">
          Carregando as informações da padaria...
        </p>
      )}
      {estado.status === 'erro' && (
        <div
          role="alert"
          className="mt-6 rounded-2xl border border-red-400/40 bg-[#1E293B] p-6 text-red-200"
        >
          <h1 className="text-xl font-semibold">
            Não foi possível carregar esta padaria.
          </h1>
          <p className="mt-2">{estado.mensagem}</p>
        </div>
      )}
      {estado.status === 'nao-encontrada' && (
        <div className="mt-6 rounded-2xl border border-slate-700 bg-[#1E293B] p-6">
          <h1 className="text-xl font-semibold">Padaria não encontrada</h1>
          <p className="mt-2 text-slate-300">
            Confira o link e tente novamente.
          </p>
        </div>
      )}
      {estado.status === 'carregado' && (
        <>
          <header className="mb-6 mt-6">
            <p className="text-sm font-semibold uppercase tracking-wide text-[#38BDF8]">
              Orçamento para evento
            </p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
              {estado.catalogo.padaria.nome}
            </h1>
          </header>

          {resultado ? (
            <section aria-labelledby="resultado-titulo">
              <div className="rounded-2xl border border-slate-700 bg-[#1E293B] p-5 shadow-xl sm:p-8">
                <p className="text-sm font-semibold uppercase tracking-wide text-[#38BDF8]">
                  Resultado do cálculo
                </p>
                <h2
                  id="resultado-titulo"
                  className="mt-2 text-2xl font-bold"
                >
                  Resumo do evento
                </h2>
                <dl className="mt-5 grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
                  <div>
                    <dt className="text-slate-400">Tipo de evento</dt>
                    <dd className="mt-1 font-semibold">
                      {formulario.dados.tipo_evento}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-400">Adultos</dt>
                    <dd className="mt-1 font-semibold">
                      {formatadorQuantidade.format(
                        Number(formulario.dados.adultos),
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-400">Crianças</dt>
                    <dd className="mt-1 font-semibold">
                      {formatadorQuantidade.format(
                        Number(formulario.dados.criancas),
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-400">Duração</dt>
                    <dd className="mt-1 font-semibold">
                      {formatadorQuantidade.format(
                        Number(formulario.dados.duracao_horas),
                      )}{' '}
                      {Number(formulario.dados.duracao_horas) === 1
                        ? 'hora'
                        : 'horas'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-400">Refeição</dt>
                    <dd className="mt-1 font-semibold">
                      {formulario.dados.com_refeicao ? 'Sim' : 'Não'}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="mt-6 space-y-6">
                {categoriasResultado.map(({ categoria, nome }) => {
                  const itens = resultado.itens.filter(
                    (item) => item.produto.categoria === categoria,
                  )
                  if (itens.length === 0) return null

                  return (
                    <section key={categoria} aria-label={nome}>
                      <h3 className="mb-3 text-lg font-bold">{nome}</h3>
                      <div className="grid gap-3">
                        {itens.map((item) => (
                          <article
                            key={item.produto.id}
                            className="rounded-2xl border border-slate-700 bg-[#1E293B] p-5"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <h4 className="text-base font-semibold">
                                {item.produto.nome}
                              </h4>
                              {sugestao?.itens.some(
                                (sugerido) =>
                                  sugerido.produto.id === item.produto.id &&
                                  sugerido.quantidade !== item.quantidade,
                              ) && (
                                <span className="shrink-0 rounded-full bg-slate-700 px-2.5 py-1 text-xs text-slate-300">
                                  Ajustado
                                </span>
                              )}
                            </div>
                            <div className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
                              <div>
                                <p className="text-slate-400">Quantidade</p>
                                <div className="mt-1 flex items-center gap-2">
                                  <button
                                    type="button"
                                    aria-label={`Diminuir quantidade de ${item.produto.nome}`}
                                    disabled={item.quantidade <= 0}
                                    onClick={() =>
                                      alterarPorPasso(
                                        item.produto.id,
                                        item.quantidade - item.produto.passo,
                                      )
                                    }
                                    className="min-h-10 min-w-10 rounded-lg border border-slate-600 text-lg font-semibold text-slate-100 enabled:hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
                                  >
                                    −
                                  </button>
                                  <input
                                    type="number"
                                    aria-label={`Quantidade de ${item.produto.nome}`}
                                    min="0"
                                    max={QUANTIDADE_MAXIMA}
                                    step={item.produto.passo}
                                    value={item.quantidade}
                                    onChange={(evento) =>
                                      alterarQuantidade(
                                        item.produto.id,
                                        evento.currentTarget.valueAsNumber,
                                      )
                                    }
                                    className="min-h-10 w-24 rounded-lg border border-slate-600 bg-[#0F172A] px-2 text-center font-semibold text-slate-100 outline-none focus:border-[#38BDF8]"
                                  />
                                  <button
                                    type="button"
                                    aria-label={`Aumentar quantidade de ${item.produto.nome}`}
                                    disabled={
                                      item.quantidade >= QUANTIDADE_MAXIMA
                                    }
                                    onClick={() =>
                                      alterarPorPasso(
                                        item.produto.id,
                                        item.quantidade + item.produto.passo,
                                      )
                                    }
                                    className="min-h-10 min-w-10 rounded-lg border border-slate-600 text-lg font-semibold text-slate-100 enabled:hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
                                  >
                                    +
                                  </button>
                                </div>
                                <p className="mt-1 text-xs text-slate-400">
                                  aprox.{' '}
                                  {formatadorQuantidade.format(
                                    item.quantidade * item.produto.rendimento,
                                  )}{' '}
                                  porções
                                </p>
                              </div>
                              <div>
                                <p className="text-slate-400">Preço unitário</p>
                                <p className="mt-1 font-semibold">
                                  {formatadorMoeda.format(item.produto.preco)}
                                </p>
                              </div>
                              <div>
                                <p className="text-slate-400">Subtotal</p>
                                <p className="mt-1 font-semibold">
                                  {formatadorMoeda.format(item.subtotal)}
                                </p>
                              </div>
                            </div>
                          </article>
                        ))}
                      </div>
                    </section>
                  )
                })}
              </div>

              {resultado.itens.length === 0 ? (
                <p className="mt-6 rounded-2xl border border-slate-700 bg-[#1E293B] p-5 text-slate-300">
                  Não há itens disponíveis para este evento.
                </p>
              ) : resultado.itens.every((item) => item.quantidade === 0) ? (
                <p className="mt-6 rounded-2xl border border-slate-700 bg-[#1E293B] p-5 text-slate-300">
                  Todos os itens foram removidos. Restaure a sugestão para
                  recuperar as quantidades recomendadas.
                </p>
              ) : (
                <div className="mt-6 rounded-2xl border border-[#38BDF8]/50 bg-[#1E293B] p-6 text-right">
                  <p className="text-sm font-semibold uppercase tracking-wide text-slate-300">
                    Total geral
                  </p>
                  <p className="mt-1 text-3xl font-bold text-[#38BDF8]">
                    {formatadorMoeda.format(resultado.total)}
                  </p>
                </div>
              )}

              <div className="mt-6 flex flex-wrap gap-3">
                {sugestao &&
                  resultado.itens.some(
                    (item) =>
                      item.quantidade !==
                      sugestao.itens.find(
                        (sugerido) =>
                          sugerido.produto.id === item.produto.id,
                      )?.quantidade,
                  ) && (
                    <button
                      type="button"
                      onClick={restaurarSugestao}
                      className="min-h-12 rounded-xl bg-[#38BDF8] px-6 font-bold text-slate-950 transition hover:bg-sky-300"
                    >
                      Restaurar sugestão
                    </button>
                  )}
                <button
                  type="button"
                  onClick={refazerCalculo}
                  className="min-h-12 rounded-xl border border-slate-500 px-6 font-semibold text-slate-100 transition hover:bg-slate-700"
                >
                  Refazer cálculo
                </button>
              </div>
            </section>
          ) : (
            <>
              <div
                aria-label={`Etapa ${formulario.etapa} de 3`}
                className="mb-6 grid grid-cols-3 gap-2"
              >
                {[1, 2, 3].map((etapa) => (
                  <div
                    key={etapa}
                    aria-current={formulario.etapa === etapa ? 'step' : undefined}
                    className={`h-1.5 rounded-full ${
                      formulario.etapa >= etapa
                        ? 'bg-[#38BDF8]'
                        : 'bg-slate-700'
                    }`}
                  />
                ))}
              </div>

              <form
                noValidate
                className="rounded-2xl border border-slate-700 bg-[#1E293B] p-5 shadow-xl sm:p-8"
              >
                {formulario.etapa === 1 && (
                  <div className="space-y-6">
                    <h2 className="text-xl font-semibold">Sobre o evento</h2>
                    <div>
                      <label
                        htmlFor="tipo_evento"
                        className="block text-sm font-medium text-slate-200"
                      >
                        Tipo de evento
                      </label>
                      <select
                        id="tipo_evento"
                        name="tipo_evento"
                        value={formulario.dados.tipo_evento}
                        onChange={(evento) =>
                          atualizarCampo('tipo_evento', evento.target.value)
                        }
                        aria-invalid={Boolean(formulario.erros.tipo_evento)}
                        aria-describedby={
                          formulario.erros.tipo_evento
                            ? 'tipo_evento-erro'
                            : undefined
                        }
                        className={classesCampo}
                      >
                        <option value="">Selecione uma opção</option>
                        {tiposEvento.map((tipoEvento) => (
                          <option key={tipoEvento} value={tipoEvento}>
                            {tipoEvento}
                          </option>
                        ))}
                      </select>
                      {tiposEvento.length === 0 && (
                        <p className="mt-2 text-sm text-slate-400">
                          Esta padaria ainda não cadastrou tipos de evento.
                        </p>
                      )}
                      {formulario.erros.tipo_evento && (
                        <p
                          id="tipo_evento-erro"
                          role="alert"
                          className="mt-2 text-sm text-red-300"
                        >
                          {formulario.erros.tipo_evento}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="duracao_horas"
                        className="block text-sm font-medium text-slate-200"
                      >
                        Duração em horas
                      </label>
                      <input
                        id="duracao_horas"
                        name="duracao_horas"
                        type="number"
                        min="1"
                        max="12"
                        step="any"
                        inputMode="decimal"
                        value={formulario.dados.duracao_horas}
                        onChange={(evento) =>
                          atualizarCampo('duracao_horas', evento.target.value)
                        }
                        aria-invalid={Boolean(formulario.erros.duracao_horas)}
                        aria-describedby={
                          formulario.erros.duracao_horas
                            ? 'duracao_horas-erro'
                            : undefined
                        }
                        className={classesCampo}
                      />
                      {formulario.erros.duracao_horas && (
                        <p
                          id="duracao_horas-erro"
                          role="alert"
                          className="mt-2 text-sm text-red-300"
                        >
                          {formulario.erros.duracao_horas}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {formulario.etapa === 2 && (
                  <div className="space-y-6">
                    <h2 className="text-xl font-semibold">Sobre os convidados</h2>
                    <div>
                      <label
                        htmlFor="adultos"
                        className="block text-sm font-medium text-slate-200"
                      >
                        Número de adultos
                      </label>
                      <input
                        id="adultos"
                        name="adultos"
                        type="number"
                        min="0"
                        step="1"
                        inputMode="numeric"
                        value={formulario.dados.adultos}
                        onChange={(evento) =>
                          atualizarCampo('adultos', evento.target.value)
                        }
                        aria-invalid={Boolean(formulario.erros.adultos)}
                        aria-describedby={
                          formulario.erros.adultos ? 'adultos-erro' : undefined
                        }
                        className={classesCampo}
                      />
                      {formulario.erros.adultos && (
                        <p
                          id="adultos-erro"
                          role="alert"
                          className="mt-2 text-sm text-red-300"
                        >
                          {formulario.erros.adultos}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="criancas"
                        className="block text-sm font-medium text-slate-200"
                      >
                        Número de crianças
                      </label>
                      <input
                        id="criancas"
                        name="criancas"
                        type="number"
                        min="0"
                        step="1"
                        inputMode="numeric"
                        value={formulario.dados.criancas}
                        onChange={(evento) =>
                          atualizarCampo('criancas', evento.target.value)
                        }
                        aria-invalid={Boolean(formulario.erros.criancas)}
                        aria-describedby={
                          formulario.erros.criancas ? 'criancas-erro' : undefined
                        }
                        className={classesCampo}
                      />
                      {formulario.erros.criancas && (
                        <p
                          id="criancas-erro"
                          role="alert"
                          className="mt-2 text-sm text-red-300"
                        >
                          {formulario.erros.criancas}
                        </p>
                      )}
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
                              formulario.dados.com_refeicao === opcao.valor
                                ? 'border-[#38BDF8] bg-sky-400/10 text-[#38BDF8]'
                                : 'border-slate-600 text-slate-200'
                            }`}
                          >
                            <input
                              type="radio"
                              name="com_refeicao"
                              value={String(opcao.valor)}
                              checked={
                                formulario.dados.com_refeicao === opcao.valor
                              }
                              onChange={() =>
                                atualizarCampo('com_refeicao', opcao.valor)
                              }
                              className="accent-[#38BDF8]"
                            />
                            {opcao.label}
                          </label>
                        ))}
                      </div>
                    </fieldset>
                  </div>
                )}

                <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
                  {formulario.etapa > 1 ? (
                    <button
                      type="button"
                      onClick={voltar}
                      className="min-h-12 rounded-xl border border-slate-500 px-6 font-semibold text-slate-100 transition hover:bg-slate-700"
                    >
                      Voltar
                    </button>
                  ) : (
                    <span />
                  )}
                  {formulario.etapa < 3 ? (
                    <button
                      type="button"
                      onClick={continuar}
                      className="min-h-12 rounded-xl bg-[#38BDF8] px-6 font-bold text-slate-950 transition hover:bg-sky-300"
                    >
                      Continuar
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={calcularOrcamento}
                      className="min-h-12 rounded-xl bg-[#38BDF8] px-6 font-bold text-slate-950 transition hover:bg-sky-300"
                    >
                      Calcular
                    </button>
                  )}
                </div>
              </form>
            </>
          )}
        </>
      )}
    </section>
  )
}

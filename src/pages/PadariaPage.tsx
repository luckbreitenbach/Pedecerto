import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  buscarCatalogoPadaria,
  type PadariaCatalogo,
} from '../lib/padarias'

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
                  className="min-h-12 rounded-xl bg-[#38BDF8] px-6 font-bold text-slate-950 transition hover:bg-sky-300"
                >
                  Calcular
                </button>
              )}
            </div>
          </form>
        </>
      )}
    </section>
  )
}

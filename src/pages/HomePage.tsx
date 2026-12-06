import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { listarPadarias, type Padaria } from '../lib/padarias'

type Estado =
  | { status: 'carregando' }
  | { status: 'erro'; mensagem: string }
  | { status: 'carregado'; padarias: Padaria[] }

export function HomePage() {
  const [estado, setEstado] = useState<Estado>({ status: 'carregando' })

  useEffect(() => {
    let ativo = true

    listarPadarias()
      .then((padarias) => {
        if (ativo) setEstado({ status: 'carregado', padarias })
      })
      .catch((erro: unknown) => {
        if (ativo) {
          setEstado({
            status: 'erro',
            mensagem:
              erro instanceof Error
                ? erro.message
                : 'Ocorreu um erro inesperado ao carregar as padarias.',
          })
        }
      })

    return () => {
      ativo = false
    }
  }, [])

  return (
    <section>
      <p className="mb-3 text-sm font-semibold uppercase tracking-wide text-amber-800">
        Calculadora para encomendas
      </p>
      <h1 className="text-4xl font-bold tracking-tight">Padaria Calc</h1>
      <p className="mt-4 text-lg text-stone-700">
        Escolha uma padaria para consultar os produtos e as regras de consumo.
      </p>

      <h2 className="mt-10 text-2xl font-semibold">Padarias</h2>
      {estado.status === 'carregando' && (
        <p className="mt-4 text-stone-600">Carregando padarias...</p>
      )}
      {estado.status === 'erro' && (
        <p role="alert" className="mt-4 text-red-800">
          {estado.mensagem}
        </p>
      )}
      {estado.status === 'carregado' && estado.padarias.length === 0 && (
        <p className="mt-4 text-stone-600">Ainda não há padarias cadastradas.</p>
      )}
      {estado.status === 'carregado' && estado.padarias.length > 0 && (
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {estado.padarias.map((padaria) => (
            <li key={padaria.id}>
              <Link
                to={`/${encodeURIComponent(padaria.slug)}`}
                className="block rounded-xl border border-amber-200 bg-white p-5 font-semibold shadow-sm transition hover:border-amber-400 hover:shadow"
              >
                {padaria.nome}
                <span className="mt-1 block text-sm font-normal text-stone-600">
                  Ver produtos e regras de consumo
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

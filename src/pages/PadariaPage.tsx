import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  buscarCatalogoPadaria,
  categorias,
  type PadariaCatalogo,
} from '../lib/padarias'

type Estado =
  | { status: 'carregando' }
  | { status: 'erro'; mensagem: string }
  | { status: 'nao-encontrada' }
  | { status: 'carregado'; catalogo: PadariaCatalogo }

const moeda = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
})

const numero = new Intl.NumberFormat('pt-BR')

export function PadariaPage() {
  const { slug = '' } = useParams()
  const [estado, setEstado] = useState<Estado>({ status: 'carregando' })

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
                : 'Ocorreu um erro inesperado ao carregar esta padaria.',
          })
        }
      })

    return () => {
      ativo = false
    }
  }, [slug])

  return (
    <section>
      <Link to="/" className="text-sm font-semibold text-amber-800 hover:underline">
        ← Todas as padarias
      </Link>

      {estado.status === 'carregando' && (
        <p className="mt-6 text-stone-600">Carregando catálogo...</p>
      )}
      {estado.status === 'erro' && (
        <p role="alert" className="mt-6 text-red-800">
          {estado.mensagem}
        </p>
      )}
      {estado.status === 'nao-encontrada' && (
        <p className="mt-6 text-stone-700">Padaria não encontrada.</p>
      )}
      {estado.status === 'carregado' && (
        <>
          <h1 className="mt-6 text-4xl font-bold tracking-tight">
            {estado.catalogo.padaria.nome}
          </h1>
          {estado.catalogo.padaria.whatsapp && (
            <p className="mt-2 text-stone-600">
              WhatsApp: {estado.catalogo.padaria.whatsapp}
            </p>
          )}

          <h2 className="mt-10 text-2xl font-semibold">Produtos disponíveis</h2>
          {estado.catalogo.produtos.length === 0 ? (
            <p className="mt-3 text-stone-600">
              Esta padaria ainda não cadastrou produtos ativos.
            </p>
          ) : (
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
              {estado.catalogo.produtos.map((produto) => (
                <li
                  key={produto.id}
                  className="rounded-xl border border-amber-200 bg-white p-5 shadow-sm"
                >
                  <p className="font-semibold">{produto.nome}</p>
                  <p className="mt-1 text-sm text-stone-600">
                    {categorias[produto.categoria]}
                  </p>
                  <p className="mt-3 text-sm text-stone-700">
                    {moeda.format(produto.preco)} · Rendimento:{' '}
                    {numero.format(produto.rendimento)} · Passo:{' '}
                    {numero.format(produto.passo)}
                  </p>
                </li>
              ))}
            </ul>
          )}

          <h2 className="mt-10 text-2xl font-semibold">Regras de consumo</h2>
          {estado.catalogo.regras.length === 0 ? (
            <p className="mt-3 text-stone-600">
              Esta padaria ainda não cadastrou regras de consumo.
            </p>
          ) : (
            <ul className="mt-4 grid gap-3">
              {estado.catalogo.regras.map((regra) => (
                <li
                  key={regra.id}
                  className="rounded-xl border border-amber-200 bg-white p-5 shadow-sm"
                >
                  <p className="font-semibold">
                    {regra.tipo_evento} · {categorias[regra.categoria]}
                  </p>
                  <p className="mt-2 text-sm text-stone-700">
                    Por adulto: {numero.format(regra.fator_adulto_sem_refeicao)}{' '}
                    sem refeição e{' '}
                    {numero.format(regra.fator_adulto_com_refeicao)} com refeição.
                  </p>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  )
}

import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import type { Categoria } from '../../lib/database.types'
import { formatarQuantidade } from '../../lib/formatacao'
import { excluirProduto, salvarProduto } from '../../lib/produtoOperacoes'
import {
  detectarNomeDuplicado,
  eErroDePermissao,
  validarFormularioProduto,
  type Produto,
} from '../../lib/produtos'
import { rotulosCategoria } from '../../lib/rotulos'
import { getSupabaseClient } from '../../lib/supabase'

type Props = { padariaId: string }

type FormValues = {
  nome: string
  categoria: Categoria
  rendimentoTexto: string
  passoTexto: string
  precoTexto: string
  ativo: boolean
}

const exemplos: Record<Categoria, { ajuda: string; exemplo: string }> = {
  salgado: {
    ajuda: 'Unidade de consumo = 1 unidade. Um cento corresponde a 100 unidades.',
    exemplo: 'Ex.: Coxinha com rendimento 100 e passo 0,5.',
  },
  doce: {
    ajuda: 'Unidade de consumo = 1 unidade. Um cento corresponde a 100 unidades.',
    exemplo: 'Ex.: Brigadeiro com rendimento 100 e passo 0,5.',
  },
  bolo: {
    ajuda: 'Unidade de consumo = 1 fatia, cerca de 100 g. Um bolo de 1 kg rende cerca de 10 fatias.',
    exemplo: 'Ex.: Bolo de chocolate com rendimento 10 e passo 1.',
  },
  bebida: {
    ajuda: 'Unidade de consumo = 500 ml. Uma garrafa de 2 litros rende 4 unidades.',
    exemplo: 'Ex.: Refrigerante 2 L com rendimento 4 e passo 1.',
  },
}

function ConfirmarExclusao({
  nome,
  carregando,
  onCancelar,
  onConfirmar,
}: {
  nome: string
  carregando: boolean
  onCancelar: () => void
  onConfirmar: () => void
}) {
  const dialogRef = useRef<HTMLDivElement>(null)
  const cancelarRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    cancelarRef.current?.focus()
    const elementoAnterior = document.activeElement as HTMLElement | null
    function tratarTecla(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault()
        onCancelar()
        return
      }
      if (event.key !== 'Tab' || !dialogRef.current) return
      const focaveis = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      )
      if (focaveis.length === 0) return
      const primeiro = focaveis[0]
      const ultimo = focaveis[focaveis.length - 1]
      if (event.shiftKey && document.activeElement === primeiro) {
        event.preventDefault()
        ultimo.focus()
      } else if (!event.shiftKey && document.activeElement === ultimo) {
        event.preventDefault()
        primeiro.focus()
      }
    }
    document.addEventListener('keydown', tratarTecla)
    return () => {
      document.removeEventListener('keydown', tratarTecla)
      elementoAnterior?.focus()
    }
  }, [onCancelar])

  return (
    <div className="fixed inset-0 z-50 flex items-end bg-slate-950/80 p-0 sm:items-center sm:justify-center sm:p-4">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-excluir"
        aria-describedby="descricao-excluir"
        className="w-full rounded-t-2xl border border-slate-700 bg-[#1E293B] p-5 sm:max-w-md sm:rounded-2xl"
      >
        <h2 id="titulo-excluir" className="text-xl font-bold">Excluir produto definitivamente?</h2>
        <p id="descricao-excluir" className="mt-3 text-slate-300">
          O produto “{nome}” será removido permanentemente. Produtos usados em orçamentos não poderão ser excluídos.
        </p>
        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button
            ref={cancelarRef}
            type="button"
            onClick={onCancelar}
            className="min-h-12 rounded-lg border border-slate-500 px-4 font-semibold"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onConfirmar}
            disabled={carregando}
            className="min-h-12 rounded-lg bg-red-600 px-4 font-bold text-white disabled:opacity-60"
          >
            {carregando ? 'Excluindo...' : 'Excluir definitivamente'}
          </button>
        </div>
      </div>
    </div>
  )
}

export function ProdutoFormPage({ padariaId }: Props) {
  const { id } = useParams()
  const navigate = useNavigate()
  const [estado, setEstado] = useState<'carregando' | 'pronto' | 'erro'>(
    id ? 'carregando' : 'pronto',
  )
  const [valores, setValores] = useState<FormValues>({
    nome: '',
    categoria: 'salgado',
    rendimentoTexto: '100',
    passoTexto: '0,5',
    precoTexto: '0',
    ativo: true,
  })
  const [inicial, setInicial] = useState('')
  const [produtos, setProdutos] = useState<Produto[]>([])
  const [erros, setErros] = useState<Record<string, string>>({})
  const [erroOperacao, setErroOperacao] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [dialogoAberto, setDialogoAberto] = useState(false)
  const [excluindo, setExcluindo] = useState(false)

  const sujo = inicial !== '' && JSON.stringify(valores) !== inicial

  useEffect(() => {
    let ativo = true
    async function carregar() {
      try {
        const supabase = getSupabaseClient()
        const [resultadoProdutos, resultadoProduto] = await Promise.all([
          supabase.from('produtos').select('*').eq('padaria_id', padariaId),
          id
            ? supabase.from('produtos').select('*').eq('padaria_id', padariaId).eq('id', id).maybeSingle()
            : Promise.resolve({ data: null, error: null }),
        ])

        if (!ativo) return
        if (resultadoProdutos.error) throw resultadoProdutos.error
        if (resultadoProduto.error) throw resultadoProduto.error
        setProdutos(resultadoProdutos.data ?? [])

        if (id) {
          if (!resultadoProduto.data) {
            setEstado('erro')
            return
          }
          const produto = resultadoProduto.data as Produto
          const carregado: FormValues = {
            nome: produto.nome,
            categoria: produto.categoria,
            rendimentoTexto: String(produto.rendimento).replace('.', ','),
            passoTexto: String(produto.passo).replace('.', ','),
            precoTexto: String(produto.preco).replace('.', ','),
            ativo: produto.ativo,
          }
          setValores(carregado)
          setInicial(JSON.stringify(carregado))
        } else {
          setInicial(JSON.stringify({
            nome: '',
            categoria: 'salgado',
            rendimentoTexto: '100',
            passoTexto: '0,5',
            precoTexto: '0',
            ativo: true,
          }))
        }
        setEstado('pronto')
      } catch (error) {
        if (!ativo) return
        console.error(error)
        setEstado('erro')
      }
    }
    void carregar()
    return () => {
      ativo = false
    }
  }, [id, padariaId])

  useEffect(() => {
    function avisar(event: BeforeUnloadEvent) {
      if (!sujo) return
      event.preventDefault()
    }
    window.addEventListener('beforeunload', avisar)
    return () => window.removeEventListener('beforeunload', avisar)
  }, [sujo])

  function atualizar(chave: keyof FormValues, valor: string | boolean) {
    setValores((atuais) => ({ ...atuais, [chave]: valor }))
  }

  function sairSemSalvar() {
    if (sujo && !window.confirm('Existem alterações não salvas. Deseja sair mesmo assim?')) {
      return
    }
    navigate('/admin/produtos')
  }

  async function enviar(event: React.FormEvent) {
    event.preventDefault()
    setErroOperacao('')
    const resultado = validarFormularioProduto(valores)
    setErros(resultado.erros)
    if (!resultado.dados) return

    setEnviando(true)
    try {
      const resposta = await salvarProduto(
        getSupabaseClient(),
        padariaId,
        resultado.dados,
        id,
      )
      if (resposta.error) {
        console.error(resposta.error)
        setErroOperacao(
          eErroDePermissao(resposta.error)
            ? 'Você não tem permissão para salvar este produto.'
            : 'Não foi possível salvar o produto.',
        )
        return
      }
      const produtoId = id ?? resposta.data?.id
      navigate('/admin/produtos', {
        state: {
          mensagem: id ? 'Produto atualizado.' : 'Produto cadastrado.',
          destaqueId: produtoId,
        },
      })
    } catch (error) {
      console.error(error)
      setErroOperacao('Não foi possível salvar o produto.')
    } finally {
      setEnviando(false)
    }
  }

  async function excluir() {
    if (!id) return
    setExcluindo(true)
    setErroOperacao('')
    try {
      const resposta = await excluirProduto(getSupabaseClient(), padariaId, id)
      if (resposta.error) {
        console.error(resposta.error)
        if (resposta.error.code === '23503') {
          setErroOperacao(
            'Este produto já aparece em orçamentos e não pode ser excluído. Desative-o para escondê-lo do cliente.',
          )
        } else if (eErroDePermissao(resposta.error)) {
          setErroOperacao('Você não tem permissão para excluir este produto.')
        } else {
          setErroOperacao('Não foi possível excluir o produto.')
        }
        setDialogoAberto(false)
        return
      }
      navigate('/admin/produtos', {
        state: { mensagem: 'Produto excluído.', destaqueId: null },
      })
    } catch (error) {
      console.error(error)
      setErroOperacao('Não foi possível excluir o produto.')
      setDialogoAberto(false)
    } finally {
      setExcluindo(false)
    }
  }

  if (estado === 'carregando') {
    return (
      <section aria-busy="true" aria-label="Carregando produto">
        <h1 className="text-3xl font-bold">Produto</h1>
        <div className="mt-6 h-96 animate-pulse rounded-2xl bg-slate-800" />
      </section>
    )
  }

  if (estado === 'erro') {
    return (
      <section role="alert">
        <h1 className="text-3xl font-bold">Produto</h1>
        <p className="mt-5 text-slate-300">Não foi possível carregar o produto.</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-5 min-h-12 rounded-lg bg-[#38BDF8] px-5 font-bold text-slate-950"
        >
          Tentar de novo
        </button>
      </section>
    )
  }

  const rendimento = Number(valores.rendimentoTexto.replace(',', '.'))
  const duplica = detectarNomeDuplicado(produtos, valores.nome, id)
  const ajuda = exemplos[valores.categoria]

  return (
    <section>
      <header className="mb-6">
        <h1 tabIndex={-1} className="text-3xl font-bold">{id ? 'Editar produto' : 'Novo produto'}</h1>
      </header>

      {erroOperacao && (
        <p role="alert" className="mb-5 rounded-lg border border-red-500/50 bg-red-950/40 p-3 text-red-100">
          {erroOperacao}
        </p>
      )}

      <form onSubmit={(event) => void enviar(event)} noValidate className="rounded-2xl border border-slate-700 bg-[#1E293B] p-4 sm:p-6">
        <div className="grid gap-5 sm:grid-cols-2">
          <label className="flex flex-col gap-2 font-semibold sm:col-span-2">
            Nome
            <input
              value={valores.nome}
              onChange={(event) => atualizar('nome', event.target.value)}
              aria-invalid={Boolean(erros.nome)}
              aria-describedby={erros.nome ? 'erro-nome' : duplica ? 'aviso-duplicado' : undefined}
              className="min-h-12 rounded-lg border border-slate-600 bg-slate-950 px-3 text-base"
            />
            {erros.nome && <span id="erro-nome" className="text-sm text-red-300">{erros.nome}</span>}
            {duplica && (
              <span id="aviso-duplicado" role="status" className="text-sm text-amber-300">
                Já existe um produto com este nome nesta padaria.
              </span>
            )}
          </label>

          <label className="flex flex-col gap-2 font-semibold">
            Categoria
            <select
              value={valores.categoria}
              onChange={(event) => atualizar('categoria', event.target.value as Categoria)}
              className="min-h-12 rounded-lg border border-slate-600 bg-slate-950 px-3 text-base"
            >
              {(Object.keys(rotulosCategoria) as Categoria[]).map((categoria) => (
                <option key={categoria} value={categoria}>{rotulosCategoria[categoria]}</option>
              ))}
            </select>
          </label>

          <div className="flex items-center gap-3 rounded-lg border border-slate-700 p-3 sm:col-span-1">
            <button
              type="button"
              role="switch"
              aria-checked={valores.ativo}
              aria-label="Produto ativo"
              onClick={() => atualizar('ativo', !valores.ativo)}
              className={`relative h-7 w-12 rounded-full border ${valores.ativo ? 'border-[#38BDF8] bg-[#38BDF8]' : 'border-slate-500 bg-slate-700'}`}
            >
              <span aria-hidden="true" className={`absolute top-1 h-5 w-5 rounded-full bg-white transition-transform ${valores.ativo ? 'left-1 translate-x-5' : 'left-1'}`} />
            </button>
            <span className="font-semibold">{valores.ativo ? 'Ativo' : 'Inativo'}</span>
          </div>

          {([
            ['rendimentoTexto', 'Rendimento', 'erro-rendimento'],
            ['passoTexto', 'Passo', 'erro-passo'],
            ['precoTexto', 'Preço (R$)', 'erro-preco'],
          ] as const).map(([chave, titulo, erroId]) => (
            <label key={chave} className="flex flex-col gap-2 font-semibold">
              {titulo}
              <input
                type="text"
                inputMode="decimal"
                value={valores[chave]}
                onChange={(event) => atualizar(chave, event.target.value)}
                aria-invalid={Boolean(erros[chave === 'rendimentoTexto' ? 'rendimento' : chave === 'passoTexto' ? 'passo' : 'preco'])}
                aria-describedby={erros[chave === 'rendimentoTexto' ? 'rendimento' : chave === 'passoTexto' ? 'passo' : 'preco'] ? erroId : undefined}
                className="min-h-12 rounded-lg border border-slate-600 bg-slate-950 px-3 text-base"
              />
              {erros[chave === 'rendimentoTexto' ? 'rendimento' : chave === 'passoTexto' ? 'passo' : 'preco'] && (
                <span id={erroId} className="text-sm text-red-300">
                  {erros[chave === 'rendimentoTexto' ? 'rendimento' : chave === 'passoTexto' ? 'passo' : 'preco']}
                </span>
              )}
            </label>
          ))}
        </div>

        <aside className="mt-5 rounded-lg border border-sky-700/50 bg-sky-950/30 p-4 text-sm text-sky-100">
          <p>{ajuda.ajuda}</p>
          <p className="mt-2">{ajuda.exemplo}</p>
          {Number.isFinite(rendimento) && rendimento > 0 && (
            <p className="mt-3 font-semibold">
              Prévia: 1 unidade vendida rende {formatarQuantidade(rendimento)} porções
            </p>
          )}
        </aside>

        <div className="mt-6 flex flex-col-reverse gap-3 border-t border-slate-700 pt-5 sm:flex-row sm:justify-end">
          {id && (
            <button
              type="button"
              onClick={() => setDialogoAberto(true)}
              className="min-h-12 rounded-lg px-4 font-semibold text-red-300 sm:mr-auto"
            >
              Excluir definitivamente
            </button>
          )}
          <button
            type="button"
            onClick={sairSemSalvar}
            className="min-h-12 rounded-lg border border-slate-500 px-5 font-semibold"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={enviando}
            className="min-h-12 rounded-lg bg-[#38BDF8] px-5 font-bold text-slate-950 disabled:cursor-wait disabled:opacity-60"
          >
            {enviando ? 'Salvando...' : id ? 'Salvar alterações' : 'Cadastrar produto'}
          </button>
        </div>
      </form>

      {dialogoAberto && (
        <ConfirmarExclusao
          nome={valores.nome}
          carregando={excluindo}
          onCancelar={() => setDialogoAberto(false)}
          onConfirmar={() => void excluir()}
        />
      )}
    </section>
  )
}

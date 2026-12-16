import { useRef, useState } from 'react'
import type { ModeloOrcamento } from '../lib/modeloOrcamento'

type Props = {
  modelo: ModeloOrcamento
  /** Classes extras para o botão, no padrão visual da página hospedeira. */
  className?: string
}

const MENSAGEM_ERRO =
  'Não foi possível gerar o PDF. Use o botão "Imprimir ou salvar em PDF".'

/**
 * Botão secundário "Baixar PDF".
 *
 * Gera o arquivo no navegador com jsPDF carregado sob demanda (import
 * dinâmico apenas ao clicar), sem enviar nada ao servidor e sem dados do
 * cliente em console ou URL. O caminho principal e acessível continua
 * sendo "Imprimir ou salvar em PDF"; se a geração falhar, a mensagem
 * orienta a usar esse botão.
 */
export function BotaoBaixarPdfOrcamento({ modelo, className }: Props) {
  const [gerando, setGerando] = useState(false)
  const [anuncio, setAnuncio] = useState('')
  const [mensagemErro, setMensagemErro] = useState('')
  const gerandoRef = useRef(false)

  async function baixar() {
    if (gerandoRef.current) return
    gerandoRef.current = true
    setGerando(true)
    setMensagemErro('')
    setAnuncio('Gerando o PDF do orçamento')

    try {
      const { gerarArquivoPdfOrcamento } = await import(
        '../lib/gerarPdfOrcamento'
      )
      const { nomeArquivo, blob } = await gerarArquivoPdfOrcamento(modelo)
      const url = URL.createObjectURL(blob)
      try {
        const link = document.createElement('a')
        link.href = url
        link.download = nomeArquivo
        document.body.appendChild(link)
        link.click()
        link.remove()
      } finally {
        window.setTimeout(() => URL.revokeObjectURL(url), 1000)
      }
      setAnuncio('PDF do orçamento gerado. Verifique a pasta de downloads.')
    } catch {
      setMensagemErro(MENSAGEM_ERRO)
      setAnuncio(MENSAGEM_ERRO)
    } finally {
      gerandoRef.current = false
      setGerando(false)
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => void baixar()}
        disabled={gerando}
        aria-busy={gerando}
        className={
          className
          ?? 'min-h-11 rounded-xl border border-slate-500 px-5 font-semibold text-slate-100 transition hover:bg-slate-700 disabled:cursor-wait disabled:opacity-70'
        }
      >
        {gerando ? 'Gerando PDF…' : 'Baixar PDF'}
      </button>
      <p aria-live="polite" className="sr-only">
        {anuncio}
      </p>
      {mensagemErro ? (
        <p role="status" className="mt-3 text-sm text-slate-300">
          {mensagemErro}
        </p>
      ) : null}
    </>
  )
}

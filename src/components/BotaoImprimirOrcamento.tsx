import { useEffect, useRef, useState } from 'react'
import type { ModeloOrcamento } from '../lib/modeloOrcamento'
import { gerarNomeArquivoOrcamento } from '../lib/nomeArquivoOrcamento'
import { DocumentoOrcamento } from './DocumentoOrcamento'

type Props = {
  modelo: ModeloOrcamento
  /** Classes extras para o botão, no padrão visual da página hospedeira. */
  className?: string
}

const MENSAGEM_SEM_IMPRESSAO =
  'Use o menu do navegador para imprimir ou salvar em PDF'

/**
 * Botão "Imprimir ou salvar em PDF" + documento em área só de impressão.
 *
 * - O documento fica escondido na tela (`.area-impressao-orcamento`) e só
 *   aparece em `@media print`; o CSS do DocumentoOrcamento esconde o
 *   restante da página (cliente ou painel) na impressão.
 * - Ao imprimir, `document.title` vira temporariamente o nome de arquivo
 *   sugerido (sem dados do cliente) e volta ao original no `afterprint`
 *   — que também dispara quando o usuário cancela —, no retorno do foco
 *   à janela ou ao desmontar, sem vazar listeners.
 * - Nada é enviado ao servidor e nada do cliente vai para console ou URL.
 */
export function BotaoImprimirOrcamento({ modelo, className }: Props) {
  const [anuncio, setAnuncio] = useState('')
  const [mensagemAlternativa, setMensagemAlternativa] = useState('')
  const restaurarRef = useRef<(() => void) | null>(null)

  useEffect(
    () => () => {
      restaurarRef.current?.()
    },
    [],
  )

  function imprimir() {
    if (typeof window.print !== 'function') {
      setMensagemAlternativa(MENSAGEM_SEM_IMPRESSAO)
      setAnuncio(MENSAGEM_SEM_IMPRESSAO)
      return
    }

    setMensagemAlternativa('')
    setAnuncio('Abrindo a janela de impressão')

    const tituloOriginal = document.title
    let restaurado = false
    const restaurar = () => {
      if (restaurado) return
      restaurado = true
      window.removeEventListener('afterprint', restaurar)
      window.removeEventListener('focus', aoVoltarFoco)
      if (document.title !== tituloOriginal) {
        document.title = tituloOriginal
      }
      if (restaurarRef.current === restaurar) {
        restaurarRef.current = null
      }
    }
    // Alguns navegadores não disparam afterprint ao cancelar; quando a
    // janela de impressão fecha, o foco volta para a página.
    const aoVoltarFoco = () => {
      window.setTimeout(restaurar, 300)
    }

    restaurarRef.current = restaurar
    window.addEventListener('afterprint', restaurar)
    window.addEventListener('focus', aoVoltarFoco)
    document.title = gerarNomeArquivoOrcamento(
      modelo.protocolo,
      modelo.padariaNome,
    )

    try {
      window.print()
    } catch {
      restaurar()
      setMensagemAlternativa(MENSAGEM_SEM_IMPRESSAO)
      setAnuncio(MENSAGEM_SEM_IMPRESSAO)
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={imprimir}
        className={
          className
          ?? 'min-h-11 rounded-xl border border-slate-500 px-5 font-semibold text-slate-100 transition hover:bg-slate-700'
        }
      >
        Imprimir ou salvar em PDF
      </button>
      <p aria-live="polite" className="sr-only">
        {anuncio}
      </p>
      {mensagemAlternativa ? (
        <p role="status" className="mt-3 text-sm text-slate-300">
          {mensagemAlternativa}
        </p>
      ) : null}
      <div className="area-impressao-orcamento" aria-hidden="true">
        <DocumentoOrcamento modelo={modelo} />
      </div>
    </>
  )
}

import { BotaoBaixarPdfOrcamento } from './BotaoBaixarPdfOrcamento'
import { BotaoImprimirOrcamento } from './BotaoImprimirOrcamento'
import {
  montarModeloOrcamento,
  type EntradaModeloOrcamento,
} from '../lib/modeloOrcamento'

type Props = {
  entrada: EntradaModeloOrcamento
  className?: string
  classNameImprimir?: string
  classNameBaixar?: string
}

/**
 * Botões "Imprimir ou salvar em PDF" + "Baixar PDF" do documento.
 *
 * Fica num componente próprio para ser carregado sob demanda
 * (React.lazy) só quando a tela de sucesso do cliente ou o detalhe do
 * pedido no painel aparecem: o modelo do documento e os botões não
 * pesam no carregamento inicial da página do cliente.
 */
export function AcoesDocumentoOrcamento({
  entrada,
  className,
  classNameImprimir,
  classNameBaixar,
}: Props) {
  const modelo = montarModeloOrcamento(entrada)

  return (
    <div className={className}>
      <BotaoImprimirOrcamento modelo={modelo} className={classNameImprimir} />
      <BotaoBaixarPdfOrcamento modelo={modelo} className={classNameBaixar} />
    </div>
  )
}

import type { ModeloOrcamento } from '../lib/modeloOrcamento'
import './DocumentoOrcamento.css'

type Props = {
  modelo: ModeloOrcamento
}

/**
 * Documento limpo do orçamento, reutilizável pelo cliente e pelo painel.
 * Recebe o modelo pronto de `montarModeloOrcamento` (src/lib).
 *
 * Na tela é um cartão branco de leitura; na impressão, o CSS
 * (DocumentoOrcamento.css) esconde o restante da página e imprime só
 * este documento em A4, preto sobre branco, independente do tema escuro.
 */
export function DocumentoOrcamento({ modelo }: Props) {
  return (
    <article className="documento-orcamento" lang="pt-BR">
      <header className="documento-orcamento__cabecalho">
        <p className="documento-orcamento__padaria">{modelo.padariaNome}</p>
        {modelo.whatsappFormatado ? (
          <p className="documento-orcamento__whatsapp">
            WhatsApp: {modelo.whatsappFormatado}
          </p>
        ) : null}
        <h1 className="documento-orcamento__titulo">
          {modelo.titulo}{' '}
          <span className="documento-orcamento__protocolo">
            {modelo.protocolo}
          </span>
        </h1>
        {modelo.emitidoEm ? (
          <p className="documento-orcamento__emissao">
            Emitido em {modelo.emitidoEm.texto}
          </p>
        ) : null}
      </header>

      <section
        className="documento-orcamento__evento"
        aria-label="Resumo do evento"
      >
        <h2>Resumo do evento</h2>
        <p>{modelo.evento.resumo}</p>
      </section>

      {modelo.cliente ? (
        <section
          className="documento-orcamento__cliente"
          aria-label="Cliente"
        >
          <h2>Cliente</h2>
          {modelo.cliente.nome ? <p>{modelo.cliente.nome}</p> : null}
          {modelo.cliente.contato ? <p>{modelo.cliente.contato}</p> : null}
        </section>
      ) : null}

      <table className="documento-orcamento__tabela">
        <caption>
          Itens do orçamento {modelo.protocolo}, agrupados por categoria
        </caption>
        <thead>
          <tr>
            <th scope="col">Item</th>
            <th scope="col" className="documento-orcamento__numero">
              Quantidade
            </th>
            <th scope="col" className="documento-orcamento__numero">
              Valor unitário
            </th>
            <th scope="col" className="documento-orcamento__numero">
              Subtotal
            </th>
          </tr>
        </thead>
        {modelo.categorias.map((categoria) => (
          <tbody key={categoria.categoria}>
            <tr className="documento-orcamento__categoria">
              <th scope="rowgroup" colSpan={4}>
                {categoria.rotulo}
              </th>
            </tr>
            {categoria.itens.map((item, indice) => (
              <tr key={`${categoria.categoria}-${indice}-${item.nome}`}>
                <th scope="row" className="documento-orcamento__item">
                  {item.nome}
                </th>
                <td className="documento-orcamento__numero">
                  {item.quantidadeFormatada}
                </td>
                <td className="documento-orcamento__numero">
                  {item.valorUnitarioFormatado}
                </td>
                <td className="documento-orcamento__numero">
                  {item.subtotalFormatado}
                </td>
              </tr>
            ))}
            <tr className="documento-orcamento__subtotal-categoria">
              <th scope="row" colSpan={3}>
                Subtotal de {categoria.rotulo}
              </th>
              <td className="documento-orcamento__numero">
                {categoria.subtotalFormatado}
              </td>
            </tr>
          </tbody>
        ))}
        <tfoot>
          <tr className="documento-orcamento__total">
            <th scope="row" colSpan={3}>
              Total geral
            </th>
            <td className="documento-orcamento__numero">
              {modelo.totalFormatado}
            </td>
          </tr>
        </tfoot>
      </table>

      <footer className="documento-orcamento__rodape">
        <p>{modelo.rodape.avisoValores}</p>
        <p>{modelo.rodape.avisoContrato}</p>
      </footer>
    </article>
  )
}

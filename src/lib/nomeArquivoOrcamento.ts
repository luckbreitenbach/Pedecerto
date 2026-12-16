/**
 * Nome de arquivo sugerido ao imprimir/salvar o orçamento em PDF.
 *
 * Função pura: recebe o protocolo e o nome da padaria e devolve algo como
 * "Orcamento-AB12CD34-PadariaCentral", sem acentos, espaços ou símbolos e
 * com tamanho limitado. Usado como `document.title` temporário durante a
 * impressão (o navegador usa o título como nome do arquivo salvo).
 * Não contém dados do cliente.
 */

const TAMANHO_MAXIMO = 60
const TAMANHO_MAXIMO_NOME = 40

function limparProtocolo(protocolo: string): string {
  return protocolo
    .replace(/[^a-zA-Z0-9]/g, '')
    .toLocaleUpperCase('pt-BR')
    .slice(0, 8)
}

function limparNomePadaria(nome: string): string {
  const semAcentos = nome
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
  const palavras = semAcentos
    .split(/[^a-zA-Z0-9]+/)
    .filter((palavra) => palavra.length > 0)
    .map(
      (palavra) =>
        palavra.charAt(0).toLocaleUpperCase('pt-BR')
        + palavra.slice(1).toLocaleLowerCase('pt-BR'),
    )
  return palavras.join('').slice(0, TAMANHO_MAXIMO_NOME)
}

export function gerarNomeArquivoOrcamento(
  protocolo: string,
  nomePadaria: string,
): string {
  const protocoloLimpo = limparProtocolo(protocolo ?? '')
  const nomeLimpo = limparNomePadaria(nomePadaria ?? '')
  const partes = ['Orcamento']
  if (protocoloLimpo) partes.push(protocoloLimpo)
  if (nomeLimpo) partes.push(nomeLimpo)
  return partes.join('-').slice(0, TAMANHO_MAXIMO).replace(/-+$/, '')
}

import { lerConfigSupabase } from './configSupabase'

/**
 * Acesso público (anon) ao PostgREST com fetch direto, sem supabase-js.
 *
 * Usado apenas pela página do cliente e pela home, nas leituras públicas
 * e na RPC `criar_orcamento`. É exatamente o mesmo contrato que o
 * supabase-js usava: mesma URL, mesma chave anon nos cabeçalhos
 * `apikey`/`Authorization`, mesmas tabelas, colunas, filtros e RLS.
 * O painel administrativo continua com o supabase-js (auth + escrita).
 *
 * Motivo: o supabase-js completo pesa ~57 kB gzip e era baixado e
 * executado antes de a página do cliente mostrar o formulário.
 */

function cabecalhos(anonKey: string): Record<string, string> {
  return {
    apikey: anonKey,
    Authorization: `Bearer ${anonKey}`,
    Accept: 'application/json',
  }
}

async function mensagemDeErro(resposta: Response): Promise<string> {
  try {
    const corpo: unknown = await resposta.json()
    if (
      corpo &&
      typeof corpo === 'object' &&
      'message' in corpo &&
      typeof corpo.message === 'string' &&
      corpo.message
    ) {
      return corpo.message
    }
  } catch {
    // Corpo não-JSON: usa o status abaixo.
  }
  return `HTTP ${resposta.status}`
}

/**
 * GET em `/rest/v1/<tabela>` com os parâmetros do PostgREST
 * (select, filtros `coluna=eq.valor`, order, limit...).
 * Devolve o JSON já parseado; lança Error com a mensagem do servidor.
 */
export async function buscarPublico<T>(
  tabela: string,
  parametros: Record<string, string>,
): Promise<T> {
  const { url, anonKey } = lerConfigSupabase()
  const busca = new URLSearchParams(parametros)
  const resposta = await fetch(`${url}/rest/v1/${tabela}?${busca}`, {
    headers: cabecalhos(anonKey),
  })

  if (!resposta.ok) {
    throw new Error(await mensagemDeErro(resposta))
  }

  return (await resposta.json()) as T
}

/**
 * POST em `/rest/v1/rpc/<funcao>` com os parâmetros nomeados (p_*),
 * igual ao `supabase.rpc(...)`. Lança Error com a mensagem do servidor.
 */
export async function chamarRpcPublica(
  funcao: string,
  parametros: Record<string, unknown>,
): Promise<void> {
  const { url, anonKey } = lerConfigSupabase()
  const resposta = await fetch(`${url}/rest/v1/rpc/${funcao}`, {
    method: 'POST',
    headers: {
      ...cabecalhos(anonKey),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(parametros),
  })

  if (!resposta.ok) {
    throw new Error(await mensagemDeErro(resposta))
  }
}

/**
 * Configuração pública do Supabase (URL + chave anon/publishable).
 *
 * Módulo separado de `supabase.ts` de propósito: a página do cliente usa
 * só fetch direto ao PostgREST (ver `restPublico.ts`) e não deve arrastar
 * o supabase-js inteiro para o carregamento inicial. O painel continua
 * usando o cliente completo via `getSupabaseClient`.
 */
export function lerConfigSupabase(): { url: string; anonKey: string } {
  const url =
    import.meta.env.VITE_SUPABASE_URL ??
    import.meta.env.NEXT_PUBLIC_SUPABASE_URL
  const anonKey =
    import.meta.env.VITE_SUPABASE_ANON_KEY ??
    import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ??
    import.meta.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY

  if (!url || !anonKey) {
    throw new Error(
      'Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env.',
    )
  }

  return { url: url.replace(/\/+$/, ''), anonKey }
}

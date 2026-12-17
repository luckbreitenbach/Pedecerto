import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { lerConfigSupabase } from './configSupabase'
import type { Database } from './database.types'

let client: SupabaseClient<Database> | undefined

export function getSupabaseClient(): SupabaseClient<Database> {
  if (client) {
    return client
  }

  const { url, anonKey } = lerConfigSupabase()

  client = createClient(url, anonKey)
  return client
}

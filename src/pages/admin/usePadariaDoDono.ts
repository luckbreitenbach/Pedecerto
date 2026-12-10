import { useCallback, useEffect, useRef, useState } from 'react'
import { getSupabaseClient } from '../../lib/supabase'

export type PadariaDoDono = {
  id: string
  nome: string
  slug: string
  whatsapp: string | null
}

export type EstadoPadariaDoDono =
  | { status: 'carregando'; padaria: null }
  | { status: 'encontrada'; padaria: PadariaDoDono }
  | { status: 'nao-encontrada'; padaria: null }
  | { status: 'erro'; padaria: null }

export function usePadariaDoDono(ownerId: string) {
  const [estado, setEstado] = useState<EstadoPadariaDoDono>({
    status: 'carregando',
    padaria: null,
  })
  const attempt = useRef(0)

  const carregar = useCallback(async () => {
    const numeroTentativa = ++attempt.current
    setEstado({ status: 'carregando', padaria: null })

    try {
      const { data, error } = await getSupabaseClient()
        .from('padarias')
        .select('id, nome, slug, whatsapp')
        .eq('owner_id', ownerId)
        .maybeSingle()

      if (numeroTentativa !== attempt.current) return
      if (error) {
        setEstado({ status: 'erro', padaria: null })
        return
      }
      if (!data) {
        setEstado({ status: 'nao-encontrada', padaria: null })
        return
      }
      setEstado({ status: 'encontrada', padaria: data })
    } catch {
      if (numeroTentativa === attempt.current) {
        setEstado({ status: 'erro', padaria: null })
      }
    }
  }, [ownerId])

  useEffect(() => {
    void carregar()
    return () => {
      attempt.current += 1
    }
  }, [carregar])

  const tentarNovamente = useCallback(() => {
    void carregar()
  }, [carregar])

  return { ...estado, tentarNovamente }
}

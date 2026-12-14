export type Categoria = 'salgado' | 'doce' | 'bolo' | 'bebida'

export type Database = {
  public: {
    Tables: {
      padarias: {
        Row: {
          id: string
          nome: string
          slug: string
          whatsapp: string | null
          owner_id: string
        }
        Insert: {
          id?: string
          nome: string
          slug: string
          whatsapp?: string | null
          owner_id: string
        }
        Update: {
          id?: string
          nome?: string
          slug?: string
          whatsapp?: string | null
          owner_id?: string
        }
        Relationships: []
      }
      produtos: {
        Row: {
          id: string
          padaria_id: string
          nome: string
          categoria: Categoria
          rendimento: number
          passo: number
          preco: number
          ativo: boolean
        }
        Insert: {
          id?: string
          padaria_id: string
          nome: string
          categoria: Categoria
          rendimento: number
          passo: number
          preco: number
          ativo?: boolean
        }
        Update: {
          id?: string
          padaria_id?: string
          nome?: string
          categoria?: Categoria
          rendimento?: number
          passo?: number
          preco?: number
          ativo?: boolean
        }
        Relationships: []
      }
      regras_consumo: {
        Row: {
          id: string
          padaria_id: string
          tipo_evento: string
          rotulo: string | null
          categoria: Categoria
          fator_adulto_sem_refeicao: number
          fator_adulto_com_refeicao: number
        }
        Insert: {
          id?: string
          padaria_id: string
          tipo_evento: string
          rotulo?: string | null
          categoria: Categoria
          fator_adulto_sem_refeicao: number
          fator_adulto_com_refeicao: number
        }
        Update: {
          id?: string
          padaria_id?: string
          tipo_evento?: string
          rotulo?: string | null
          categoria?: Categoria
          fator_adulto_sem_refeicao?: number
          fator_adulto_com_refeicao?: number
        }
        Relationships: []
      }
      orcamentos: {
        Row: {
          id: string
          padaria_id: string
          tipo_evento: string
          adultos: number
          criancas: number
          com_refeicao: boolean
          total: number
          nome_cliente: string
          contato_cliente: string
          criado_em: string
        }
        Insert: {
          id?: string
          padaria_id: string
          tipo_evento: string
          adultos: number
          criancas: number
          com_refeicao?: boolean
          total?: number
          nome_cliente: string
          contato_cliente: string
          criado_em?: string
        }
        Update: {
          id?: string
          padaria_id?: string
          tipo_evento?: string
          adultos?: number
          criancas?: number
          com_refeicao?: boolean
          total?: number
          nome_cliente?: string
          contato_cliente?: string
          criado_em?: string
        }
        Relationships: []
      }
      itens_orcamento: {
        Row: {
          id: string
          orcamento_id: string
          produto_id: string
          quantidade: number
          subtotal: number
        }
        Insert: {
          id?: string
          orcamento_id: string
          produto_id: string
          quantidade: number
          subtotal: number
        }
        Update: {
          id?: string
          orcamento_id?: string
          produto_id?: string
          quantidade?: number
          subtotal?: number
        }
        Relationships: []
      }
    }
    Views: Record<string, never>
    Functions: {
      criar_orcamento: {
        Args: {
          p_id: string
          p_slug: string
          p_tipo_evento: string
          p_adultos: number
          p_criancas: number
          p_com_refeicao: boolean
          p_nome: string
          p_contato: string
          p_itens: unknown
        }
        Returns: undefined
      }
    }
    Enums: Record<string, never>
    CompositeTypes: Record<string, never>
  }
}

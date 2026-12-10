# Retrospectiva — Sprint 1

## O que deu certo

- [preencher]

## O que não deu

- [preencher]

## O que mudar

### Começar

- [preencher]

### Parar

- [preencher]

### Continuar

- [preencher]

## Métricas

| Métrica | Resultado |
|---|---|
| Tarefas planejadas | [preencher] |
| Tarefas concluídas | [preencher] |
| Taxa de conclusão | [preencher] |
| Lighthouse — Performance | 96 |
| Lighthouse — Acessibilidade | 100 |
| Lighthouse — Boas práticas | 100 |
| Lighthouse — SEO | 100 |

## Impedimentos e como foram resolvidos

| Impedimento | Como foi resolvido |
|---|---|
| Seeds antigos incompatíveis com o banco novo | Os seeds existentes foram separados em migrações compatíveis com o esquema atual e a migração piloto passou a atualizar ou inserir apenas os dados aplicáveis ao banco novo. |
| Chaves do Supabase em outro lugar do painel | Foi feita a configuração no `.env` com as variáveis usadas pelo Vite, usando a URL do projeto e a chave publicável/anon conforme disponibilizada pelo painel. |
| Agente sem acesso ao `.env` | O agente recebeu apenas a orientação de configuração necessária, sem exposição ou leitura de valores secretos; a configuração local foi mantida no `.env`. |

## Decisões técnicas

- Regras de consumo ficam no banco de dados, vinculadas à padaria e ao tipo de evento.
- O cálculo continua no frontend, enquanto o Supabase fornece catálogo, padaria e regras.
- Orçamentos públicos são anônimos e não usam `.select()` imediatamente após o insert anônimo.
- O identificador do orçamento é gerado localmente com `crypto.randomUUID()`.
- Os nomes das colunas do banco são usados como referência para migrações e consultas.

Decisões pendentes:

- [preencher]

## Lições aprendidas

- [preencher]

# Plano da Sprint 2

## Meta

A padaria configura tudo sozinha e recebe orçamentos.

## Histórias de usuário

### Dia 7 — Login da padaria

Como dona da padaria, quero entrar em uma área administrativa protegida, para administrar apenas os dados da minha própria padaria.

**Critérios de aceite**

- Existe autenticação da padaria usando Supabase Auth.
- Existe uma rota `/admin`.
- `/admin` exige usuário autenticado.
- `/admin` é carregada com lazy loading.
- Usuários não autenticados são redirecionados para login.
- O dono visualiza apenas a padaria vinculada ao seu usuário.

**Estimativa:** G

### Dia 8 — CRUD de produtos

Como dona da padaria, quero cadastrar e editar produtos, para manter nome, categoria, rendimento, passo, preço e disponibilidade atualizados.

**Critérios de aceite**

- É possível criar, listar, editar e desativar ou ativar produtos.
- Os campos obrigatórios são nome, categoria, rendimento, passo e preço.
- Categoria aceita somente salgado, doce, bolo ou bebida.
- Rendimento e preço não podem ser negativos.
- Passo deve ser maior que zero.
- O produto editado pertence somente à padaria do usuário autenticado.

**Estimativa:** G

### Dia 9 — Regras de consumo

Como dona da padaria, quero configurar fatores de consumo por evento e categoria, para adaptar as sugestões aos produtos e ao perfil dos meus eventos.

**Critérios de aceite**

- Existe uma tela por evento e categoria.
- Eventos e categorias podem ser listados e editados.
- Cada regra apresenta fatores com e sem refeição.
- Fatores não podem ser negativos.
- Não são permitidas regras duplicadas para o mesmo evento e categoria na mesma padaria.
- Uma mensagem valida ou impede o salvamento de dados inválidos.

**Estimativa:** G

### Dia 10 — Orçamentos e pedidos

Como cliente, quero enviar meus dados de orçamento anonimamente; como dona da padaria, quero listar esses pedidos no painel.

**Critérios de aceite**

- O cliente pode salvar um orçamento.
- O insert anônimo não usa `.select()` após a operação.
- O identificador do orçamento é gerado com `crypto.randomUUID()`.
- Os itens do orçamento são associados ao identificador gerado.
- Dados técnicos de erro não são exibidos ao usuário.
- O dono vê somente pedidos da própria padaria.
- O painel lista pedidos com data e resumo do orçamento.

**Estimativa:** G

### Dia 11 — Enviar por WhatsApp

Como dona da padaria, quero enviar um orçamento formatado por WhatsApp, para responder ao cliente de forma rápida.

**Critérios de aceite**

- Existe um botão “Enviar por WhatsApp”.
- A mensagem contém padaria, resumo do evento, itens, quantidades e total.
- O WhatsApp seleciona o telefone configurado pela padaria ou cliente.
- A mensagem é codificada corretamente na URL.
- Nenhum dado técnico ou secreto é incluído na mensagem.

**Estimativa:** M

### Dia 12 — Revisão e validação

Como time e padaria piloto, queremos revisar a implementação com dados reais, para confirmar que ela está pronta para uso.

**Critérios de aceite**

- Os fluxos principais são testados manualmente com a padaria.
- Testes automatizados relevantes passam.
- Build e lint passam.
- O cadastro, cálculo, orçamento e envio por WhatsApp são validados.
- Feedback da padaria é registrado.
- Pendências são priorizadas para a próxima sprint.

**Estimativa:** M

## Riscos

| Risco | Impacto | Mitigação |
|---|---|---|
| RLS incorreta permite acesso cruzado entre padarias | Alto | Cobrir consultas por `padaria_id` e testar com usuários de padarias diferentes. |
| Configuração incorreta do Supabase Auth | Alto | Validar URL de redirecionamento, confirmação de cadastro e sessão antes da demonstração. |
| Dados inconsistentes em produtos ou regras | Alto | Validar campos obrigatórios, fatores positivos e integridade das categorias. |
| Escopo excessivo atrasa o fluxo principal | Médio | Aplicar a regra de corte e priorizar cálculo, catálogo editável e WhatsApp. |
| Navegador não oferece suporte a recursos usados pela aplicação | Médio | Validar fallback para `crypto.randomUUID()` ou considerar um gerador compatível em navegador suportado. |

## Regra de corte

1. Cortar pacotes premium.
2. Depois, cortar PDF.
3. Depois, cortar eventos extras.

Nunca cortar:

- Cálculo.
- Catálogo editável.
- WhatsApp.

## Definition of Done geral

- Código integrado à branch principal.
- Critérios de aceite da história verificados.
- Testes relevantes passando.
- Build e lint concluídos.
- Fluxos sensíveis validados com pelo menos um usuário de padaria e dados fictícios.
- RLS e isolamento por padaria confirmados.
- Sem detalhes técnicos expostos ao usuário.
- Documentação ou instrução operacional atualizada quando necessário.
- Pendências e riscos registrados.

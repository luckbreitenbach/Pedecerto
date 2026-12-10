# Changelog

Todas as mudanças relevantes deste projeto serão documentadas neste arquivo.

## [0.1.0] - 2026-12-10

### Dia 1

- Configuração inicial do projeto web com React, TypeScript, Vite e Tailwind CSS.
- Estrutura de rotas para página inicial, página pública da padaria e página de testes.
- Criação do esquema inicial no Supabase com padarias, produtos, regras de consumo e orçamentos.
- Configuração das políticas RLS para leitura pública e acesso administrativo básico.

### Dia 2

- Implementação do motor de cálculo em TypeScript.
- Aplicação de fatores por tipo de evento, duração, refeição e perfil adulto/criança.
- Margem de segurança e arredondamento das quantidades para os passos vendidos pela padaria.
- Testes automatizados para cálculo, formatação e validação dos resultados.

### Dia 3

- Integração da página pública com padarias, produtos ativos e regras de consumo do Supabase.
- Criação do catálogo piloto e das regras iniciais de consumo.
- Seleção inicial e filtragem das categorias e produtos do evento.
- Validação dos dados da etapa de convidados e da seleção de produtos.

### Dia 4

- Conversão do formulário em um fluxo em quatro etapas.
- Resumo do evento, subtotal por categoria e custo médio por convidado.
- Grupos recolhíveis com subtotais e indicação de múltiplas opções.
- Ajuste manual de quantidades, restauração da sugestão e recálculo.
- Leitura em voz da página e do resultado, com controles de pausa e interrupção.

### Dia 5

- Tratamento amigável dos estados de carregamento, catálogo vazio, padaria não encontrada e erro de rede.
- Validação de resultados inválidos e estado vazio.
- Mensagens acessíveis com `aria-live`, `role="alert"` e estados de foco.
- Metadados SEO, favicon, tema escuro, Open Graph, imagem social e `robots.txt`.
- Auditoria Lighthouse mobile da página `/piloto`.
- Documentação no `README.md` com execução, testes, configuração do `.env` e migrações do Supabase.

### Pendente

- Envio do orçamento por WhatsApp.
- Painel da padaria para administrar produtos, regras e orçamentos.
- Exportação ou geração de PDF.

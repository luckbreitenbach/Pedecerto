# padaria-calc

Aplicação web para calcular quantidades e valores de encomendas de padarias e confeitarias em eventos. A calculadora busca padarias, produtos ativos e regras de consumo cadastradas no Supabase e mostra o orçamento por categoria.

## Stack

- React 19
- TypeScript
- Vite
- Tailwind CSS
- React Router
- Supabase
- Vitest e Testing Library

## Pré-requisitos

- Node.js 18 ou superior
- npm
- Conta e projeto no Supabase

## Como rodar

Instale as dependências e inicie o servidor de desenvolvimento:

```bash
npm install
npm run dev
```

O Vite exibirá o endereço local da aplicação no terminal. A página pública de uma padaria usa a rota `/<slug-da-padaria>`.

## Configuração do `.env`

Crie o arquivo `.env` a partir do exemplo:

```bash
cp .env.example .env
```

Preencha as variáveis com os dados do projeto Supabase:

```env
VITE_SUPABASE_URL=https://seu-projeto.supabase.co
VITE_SUPABASE_ANON_KEY=sua-chave-publica
```

Também são aceitas as variantes `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, mantidas para compatibilidade.

## Configuração do Supabase

1. Crie um projeto no Supabase.
2. Abra o **SQL Editor**.
3. Execute, na ordem, as migrações em `supabase/migrations/`:
   - `20261206174500_create_multi_bakery_schema.sql`: cria padarias, produtos, regras de consumo e orçamentos, além das políticas RLS e os índices.
   - `20261209222440_expand_piloto_catalog.sql`: inclui o catálogo e as regras iniciais da padaria cujo slug seja `piloto`.
4. Cadastre pelo menos uma padaria na tabela `padarias`. Para que a migração de catálogo piloto seja aplicada, essa padaria deve ter `slug = 'piloto'`.
5. Confirme no painel do Supabase que a leitura pública de `padarias`, `produtos` e `regras_consumo` está habilitada pelas políticas RLS.

Os arquivos SQL podem ser executados diretamente no SQL Editor. A segunda migração funciona como seed de produtos e regras para o catálogo piloto. Se usar a CLI do Supabase em um projeto já ligado, os arquivos podem ser aplicados com `npx supabase db push`.

## Testes

Execute a suíte uma vez:

```bash
npm test
```

Ou mantenha os testes em modo watch:

```bash
npm run test:watch
```

Build e lint:

```bash
npm run build
npm run lint
```

## Funcionalidades prontas

- Cálculo de quantidades e valores por produto e categoria.
- Formulário em passos para evento, convidados e seleção de itens.
- Seleção de categorias e produtos ativos do catálogo.
- Ajuste manual das quantidades no resultado.
- Subtotais por categoria e resumo do orçamento.
- Restaurar sugestão e refazer o cálculo.
- Leitura em voz do formulário e do resultado, com pausa e interrupção quando o navegador oferece suporte.
- Estados amigáveis para carregamento, catálogo indisponível, padaria inexistente, rede e cálculo inválido.
- Grupos recolhíveis, mensagens acessíveis com `aria-live`, foco visível e indicadores para leitores de tela.

## Status

Funcionalidades existentes estão em uso ou em validação no projeto.

Ainda faltam:

- Envio do orçamento por WhatsApp.
- Painel da padaria para administrar produtos, regras e orçamentos.
- Exportação ou geração de PDF.

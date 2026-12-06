# padaria-calc

Calculadora de quantidades para encomendas de padarias e confeitarias.

## Stack

React, TypeScript, Vite, Tailwind CSS e Supabase.

## Instalação e execução

```bash
npm install
npm run dev
```

## Supabase

Copie o exemplo para `.env`:

```bash
cp .env.example .env
```

Preencha o arquivo com a URL do projeto e a chave publishable do Supabase:

```env
NEXT_PUBLIC_SUPABASE_URL=https://seu-projeto.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sua-chave-publica
```

O esquema e as políticas RLS estão em `supabase/migrations/20261206174500_create_multi_bakery_schema.sql`; cole o conteúdo no SQL Editor do Supabase para aplicá-lo.

## Status

Em desenvolvimento.

A página inicial lista as padarias públicas; acesse `/<slug-da-padaria>` para ver produtos ativos e regras de consumo cadastrados no Supabase.

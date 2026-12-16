import { expect, test as base, type Page } from '@playwright/test'

/**
 * Mocks de rede do Supabase para os testes E2E.
 *
 * O app roda com VITE_SUPABASE_URL=https://pedecerto-e2e.supabase.co
 * (ver playwright.config.ts) e TODAS as chamadas a esse host são
 * interceptadas com page.route e respondidas aqui, com dados simulados.
 * Nenhuma credencial real, nenhum banco real e nenhuma chave
 * service_role são usados.
 *
 * Os contratos seguem o código real:
 * - src/lib/padarias.ts      -> GET /rest/v1/padarias|produtos|regras_consumo
 * - src/pages/PadariaPage.tsx -> POST /rest/v1/rpc/criar_orcamento
 * - src/lib/AuthProvider.tsx  -> sessão em localStorage + /auth/v1/*
 * - páginas do painel         -> GET /rest/v1/produtos|regras_consumo|orcamentos
 */

export const SUPABASE_HOST = 'pedecerto-e2e.supabase.co'

export const PADARIA_ID = '11111111-1111-4111-8111-111111111111'
export const OWNER_ID = '22222222-2222-4222-8222-222222222222'

export type ProdutoMock = {
  id: string
  padaria_id: string
  nome: string
  categoria: 'salgado' | 'doce' | 'bolo' | 'bebida'
  rendimento: number
  passo: number
  preco: number
  ativo: boolean
}

// Padaria "piloto" de exemplo: 4 categorias, 2 produtos por categoria.
// Salgados/doces/bolo/bebida seguem os valores do catálogo de conferência
// (src/lib/conferenciaPiloto.test.ts e criarCatalogoFicticio em
// src/lib/padarias.ts), completados com o 2º bolo e a 2ª bebida.
export const produtosPiloto: ProdutoMock[] = [
  { id: '33333333-3333-4333-8333-333333333301', padaria_id: PADARIA_ID, nome: 'Bolinha de queijo', categoria: 'salgado', rendimento: 100, passo: 0.5, preco: 100, ativo: true },
  { id: '33333333-3333-4333-8333-333333333302', padaria_id: PADARIA_ID, nome: 'Coxinha', categoria: 'salgado', rendimento: 100, passo: 0.5, preco: 90, ativo: true },
  { id: '33333333-3333-4333-8333-333333333303', padaria_id: PADARIA_ID, nome: 'Beijinho', categoria: 'doce', rendimento: 100, passo: 0.5, preco: 100, ativo: true },
  { id: '33333333-3333-4333-8333-333333333304', padaria_id: PADARIA_ID, nome: 'Brigadeiro', categoria: 'doce', rendimento: 100, passo: 0.5, preco: 110, ativo: true },
  { id: '33333333-3333-4333-8333-333333333305', padaria_id: PADARIA_ID, nome: 'Bolo de chocolate', categoria: 'bolo', rendimento: 10, passo: 1, preco: 130, ativo: true },
  { id: '33333333-3333-4333-8333-333333333306', padaria_id: PADARIA_ID, nome: 'Bolo de cenoura', categoria: 'bolo', rendimento: 10, passo: 1, preco: 120, ativo: true },
  { id: '33333333-3333-4333-8333-333333333307', padaria_id: PADARIA_ID, nome: 'Água 1,5L', categoria: 'bebida', rendimento: 3, passo: 1, preco: 6, ativo: true },
  { id: '33333333-3333-4333-8333-333333333308', padaria_id: PADARIA_ID, nome: 'Refrigerante 2L', categoria: 'bebida', rendimento: 4, passo: 1, preco: 12, ativo: true },
]

type RegraMock = {
  id: string
  padaria_id: string
  tipo_evento: string
  rotulo: string | null
  categoria: ProdutoMock['categoria']
  fator_adulto_sem_refeicao: number
  fator_adulto_com_refeicao: number
}

function regrasDoEvento(
  tipoEvento: string,
  fatores: Record<ProdutoMock['categoria'], [number, number]>,
): RegraMock[] {
  return (Object.entries(fatores) as [ProdutoMock['categoria'], [number, number]][]).map(
    ([categoria, [semRefeicao, comRefeicao]], indice) => ({
      id: `44444444-4444-4444-8444-${tipoEvento === 'aniversario' ? '44444444440' : '44444444441'}${indice + 1}`,
      padaria_id: PADARIA_ID,
      tipo_evento: tipoEvento,
      rotulo: null,
      categoria,
      fator_adulto_sem_refeicao: semRefeicao,
      fator_adulto_com_refeicao: comRefeicao,
    }),
  )
}

// Regras para aniversário e casamento.
// Observação: a migração real da padaria piloto não tem regras de
// aniversário (ver src/lib/conferenciaPiloto.test.ts, cenário A/B
// "SEM REGRAS"). Para o mock, aniversário usa os mesmos fatores do
// catálogo fictício de src/lib/padarias.ts (salgado 12/5, doce 6/4,
// bolo 1/1, bebida 2/2).
export const regrasPiloto: RegraMock[] = [
  ...regrasDoEvento('aniversario', {
    salgado: [12, 5],
    doce: [6, 4],
    bolo: [1, 1],
    bebida: [2, 2],
  }),
  ...regrasDoEvento('casamento', {
    salgado: [15, 6],
    doce: [8, 5],
    bolo: [1, 1],
    bebida: [3, 3],
  }),
]

/**
 * Cenário de conferência: 20 adultos, 0 crianças, aniversário,
 * sem refeição, 3 h, com os 8 produtos selecionados.
 *
 * Pela fórmula de src/lib/calculo.ts (pessoas equivalentes = 20,
 * fator de duração = 1, margem de 8%, demanda dividida entre os
 * 2 produtos da categoria e arredondada para cima no passo):
 * - salgados: 20*12*1,08/2 = 129,6 un/produto -> 1,5 cento cada
 * - doces:    20*6*1,08/2  = 64,8 un/produto  -> 1 cento cada
 * - bolos:    20*1*1,08/2  = 10,8 fatias      -> 2 unidades cada
 * - Água:     20*2*1,08/2  = 21,6 porções / 3 -> 8 unidades
 * - Refrig.:  21,6 / 4                         -> 6 unidades
 * Total: 150+135 + 100+110 + 260+240 + 48+72 = R$ 1.115,00.
 */
export const quantidadesEsperadas: Record<string, string> = {
  'Bolinha de queijo': '1.5',
  Coxinha: '1.5',
  Beijinho: '1',
  Brigadeiro: '1',
  'Bolo de chocolate': '2',
  'Bolo de cenoura': '2',
  'Água 1,5L': '8',
  'Refrigerante 2L': '6',
}

export const TOTAL_ESPERADO = 'R$ 1.115,00'
// Após aumentar Bolinha de queijo em 0,5 cento (+R$ 50,00).
export const TOTAL_APOS_AJUSTE = 'R$ 1.165,00'

export type OpcoesMock = {
  /** WhatsApp cadastrado na padaria (padrão: celular válido formatado). */
  whatsapp?: string | null
  /** Comportamento da RPC criar_orcamento. */
  rpc?: 'sucesso' | 'falha-rede' | 'lento'
  /** Semeia uma sessão simulada no localStorage (painel logado). */
  comSessao?: boolean
}

export type RegistroMock = {
  /** Corpos JSON de cada chamada a criar_orcamento. */
  chamadasRpc: Record<string, unknown>[]
  /** Todas as requisições ao host fictício do Supabase. */
  requisicoesSupabase: string[]
}

const usuarioSimulado = {
  id: OWNER_ID,
  aud: 'authenticated',
  role: 'authenticated',
  email: 'dono@piloto.example',
  email_confirmed_at: '2026-01-01T00:00:00.000Z',
  phone: '',
  confirmed_at: '2026-01-01T00:00:00.000Z',
  last_sign_in_at: '2026-01-01T00:00:00.000Z',
  app_metadata: { provider: 'email', providers: ['email'] },
  user_metadata: {},
  identities: [],
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-01-01T00:00:00.000Z',
  is_anonymous: false,
}

function sessaoSimulada() {
  const agora = Math.floor(Date.now() / 1000)
  return {
    access_token: 'access-token-ficticio-e2e',
    refresh_token: 'refresh-token-ficticio-e2e',
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: agora + 3600,
    user: usuarioSimulado,
  }
}

export async function instalarMocksSupabase(
  page: Page,
  opcoes: OpcoesMock = {},
): Promise<RegistroMock> {
  const registro: RegistroMock = { chamadasRpc: [], requisicoesSupabase: [] }
  const whatsapp = opcoes.whatsapp === undefined ? '(51) 99999-1234' : opcoes.whatsapp

  const padaria = {
    id: PADARIA_ID,
    nome: 'Padaria Piloto',
    slug: 'piloto',
    whatsapp,
    owner_id: OWNER_ID,
  }

  const pedidos = [
    {
      id: '55555555-5555-4555-8555-555555555555',
      padaria_id: PADARIA_ID,
      tipo_evento: 'aniversario',
      adultos: 20,
      criancas: 0,
      com_refeicao: false,
      total: 1115,
      nome_cliente: 'Cliente Exemplo',
      contato_cliente: '(51) 98888-7777',
      criado_em: new Date().toISOString(),
    },
  ]

  if (opcoes.comSessao) {
    // Chave padrão do supabase-js: sb-<primeiro trecho do host>-auth-token
    await page.addInitScript((sessao) => {
      window.localStorage.setItem(
        'sb-pedecerto-e2e-auth-token',
        JSON.stringify(sessao),
      )
    }, sessaoSimulada())
  }

  await page.route(`https://${SUPABASE_HOST}/**`, async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const caminho = url.pathname
    registro.requisicoesSupabase.push(`${request.method()} ${caminho}`)

    const json = (body: unknown, status = 200) =>
      route.fulfill({
        status,
        contentType: 'application/json',
        headers: {
          'access-control-allow-origin': '*',
          'content-range': '0-0/1',
        },
        body: JSON.stringify(body),
      })

    if (request.method() === 'OPTIONS') {
      return route.fulfill({
        status: 204,
        headers: {
          'access-control-allow-origin': '*',
          'access-control-allow-headers': '*',
          'access-control-allow-methods': '*',
        },
      })
    }

    // ---- Auth ------------------------------------------------------------
    if (caminho.startsWith('/auth/v1/')) {
      if (caminho === '/auth/v1/token' && url.searchParams.get('grant_type') === 'password') {
        // Login sempre recusado nos mocks (credenciais fictícias).
        return json(
          {
            error: 'invalid_grant',
            error_description: 'Invalid login credentials',
            code: 'invalid_credentials',
            msg: 'Invalid login credentials',
          },
          400,
        )
      }
      if (caminho === '/auth/v1/token') {
        return json(sessaoSimulada())
      }
      if (caminho === '/auth/v1/user') {
        return opcoes.comSessao
          ? json(usuarioSimulado)
          : json({ message: 'User not found' }, 401)
      }
      if (caminho === '/auth/v1/logout') {
        return route.fulfill({ status: 204, body: '' })
      }
      return json({})
    }

    // ---- RPC criar_orcamento ---------------------------------------------
    if (caminho === '/rest/v1/rpc/criar_orcamento') {
      const corpo = request.postDataJSON() as Record<string, unknown>
      registro.chamadasRpc.push(corpo)
      if (opcoes.rpc === 'falha-rede') {
        return route.abort('failed')
      }
      if (opcoes.rpc === 'lento') {
        await new Promise((resolve) => setTimeout(resolve, 800))
      }
      // A função real retorna void.
      return route.fulfill({ status: 204, body: '' })
    }

    // ---- REST (PostgREST) -------------------------------------------------
    if (caminho === '/rest/v1/padarias') {
      if (request.method() !== 'GET') return json([])
      const slug = url.searchParams.get('slug')?.replace(/^eq\./, '')
      const ownerId = url.searchParams.get('owner_id')?.replace(/^eq\./, '')
      if (slug && slug !== 'piloto') return json([])
      if (ownerId && ownerId !== OWNER_ID) return json([])
      return json([padaria])
    }
    if (caminho === '/rest/v1/produtos') {
      if (request.method() !== 'GET') return json([])
      return json(produtosPiloto)
    }
    if (caminho === '/rest/v1/regras_consumo') {
      if (request.method() !== 'GET') return json([])
      return json(regrasPiloto)
    }
    if (caminho === '/rest/v1/orcamentos') {
      return json(pedidos)
    }
    if (caminho === '/rest/v1/itens_orcamento') {
      return json([])
    }

    // Qualquer outra chamada ao Supabase: responde vazio em vez de
    // deixar escapar para a rede real.
    return json([])
  })

  return registro
}

/**
 * Percorre o fluxo do cliente até a tela de resultado usando o cenário
 * de conferência. Observação sobre a UI real atual: são 4 etapas
 * (evento, convidados, itens, revisão com nome/contato) e o botão de
 * envio na tela de resultado é "Salvar pedido".
 */
export async function preencherAteResultado(
  page: Page,
  dados: { nome?: string; contato?: string } = {},
) {
  await page.goto('/piloto')
  await expect(
    page.getByRole('heading', { name: 'Padaria Piloto' }),
  ).toBeVisible()

  // Etapa 1: evento
  await page.getByLabel('Tipo de evento').selectOption('aniversario')
  await page.getByLabel('Duração em horas').fill('3')
  await page.getByRole('button', { name: 'Continuar' }).click()

  // Etapa 2: convidados (20 adultos, 0 crianças, sem refeição)
  await expect(
    page.getByRole('heading', { name: 'Sobre os convidados' }),
  ).toBeVisible()
  await page.getByLabel('Número de adultos').fill('20')
  await page.getByLabel('Número de crianças').fill('0')
  await page.getByRole('radio', { name: 'Não' }).check()
  await page.getByRole('button', { name: 'Continuar' }).click()

  // Etapa 3: seleção de itens (os 8 produtos já vêm marcados)
  await expect(
    page.getByRole('heading', { name: 'O que você quer incluir?' }),
  ).toBeVisible()
  for (const produto of produtosPiloto) {
    await expect(
      page.getByRole('button', { name: new RegExp(produto.nome) }),
    ).toHaveAttribute('aria-pressed', 'true')
  }
  await page.getByRole('button', { name: 'Continuar' }).click()

  // Etapa 4: revisão + nome/contato, depois Calcular
  await expect(
    page.getByRole('heading', { name: 'Revise seu evento' }),
  ).toBeVisible()
  await page.getByLabel('Nome', { exact: true }).fill(dados.nome ?? 'Maria Exemplo')
  await page
    .getByLabel('Contato', { exact: true })
    .fill(dados.contato ?? '(51) 98888-7777')
  await page.getByRole('button', { name: 'Calcular' }).click()

  await expect(
    page.getByRole('heading', { name: 'Resumo do evento' }),
  ).toBeVisible()
}

export async function conferirQuantidades(page: Page) {
  for (const [nome, quantidade] of Object.entries(quantidadesEsperadas)) {
    await expect(
      page.getByRole('spinbutton', { name: `Quantidade de ${nome}`, exact: true }),
    ).toHaveValue(
      quantidade,
    )
  }
  await expect(page.getByText(TOTAL_ESPERADO).first()).toBeVisible()
}

export const test = base
export { expect }

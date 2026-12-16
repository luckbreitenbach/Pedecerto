import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { PDFParse } from 'pdf-parse'
import {
  conferirQuantidades,
  expect,
  instalarMocksSupabase,
  PADARIA_ID,
  preencherAteResultado,
  produtosPiloto,
  SUPABASE_HOST,
  test,
  TOTAL_ESPERADO,
  type ProdutoMock,
} from './fixtures'

/**
 * Verificação da impressão e do PDF do orçamento, sem banco real e sem
 * credenciais: a rede do Supabase é simulada pelos mocks de
 * e2e/fixtures.ts (page.route), como nos demais e2e.
 *
 * O PDF é gerado pelo próprio Chromium headless (page.pdf em A4,
 * respeitando o @page do CSS) e o texto é extraído com pdf-parse
 * (devDependency, só para testes) para conferir protocolo, itens com
 * acentos, total, repetição do cabeçalho da tabela e paginação.
 */

const PEDIDO_ID = '55555555-5555-4555-8555-555555555555'
const PROTOCOLO_PEDIDO = '55555555'

function normalizar(texto: string): string {
  return texto.replace(/\s+/g, ' ').trim()
}

type PdfExtraido = {
  /** Texto normalizado de cada página, na ordem. */
  paginas: string[]
  /** Texto normalizado do documento inteiro. */
  texto: string
}

async function extrairPdf(buffer: Buffer): Promise<PdfExtraido> {
  expect(buffer.subarray(0, 4).toString()).toBe('%PDF')
  expect(buffer.length).toBeGreaterThan(1000)
  const parser = new PDFParse({ data: new Uint8Array(buffer) })
  try {
    const resultado = await parser.getText()
    return {
      paginas: resultado.pages.map((pagina) => normalizar(pagina.text)),
      texto: normalizar(resultado.text),
    }
  } finally {
    await parser.destroy()
  }
}

/** Gera o PDF A4 da página atual com a mídia de impressão emulada. */
async function gerarPdfA4(page: Page): Promise<PdfExtraido> {
  await page.emulateMedia({ media: 'print' })
  const buffer = await page.pdf({
    format: 'A4',
    // Respeita o @page { size: A4; margin: 15mm } do documento.
    preferCSSPageSize: true,
    printBackground: true,
  })
  return extrairPdf(buffer)
}

/**
 * Cenário de conferência (20 adultos, aniversário, sem refeição, 3 h)
 * até a tela de sucesso; devolve o protocolo exibido.
 */
async function irAteSucesso(page: Page): Promise<string> {
  const registro = await instalarMocksSupabase(page)
  await preencherAteResultado(page)
  await conferirQuantidades(page)
  await page.getByRole('button', { name: 'Salvar pedido' }).click()
  await expect(
    page.getByRole('heading', { name: 'Orçamento enviado' }),
  ).toBeVisible()
  expect(registro.chamadasRpc).toHaveLength(1)
  return String(registro.chamadasRpc[0].p_id)
    .replace(/-/g, '')
    .slice(0, 8)
    .toUpperCase()
}

type ItemMock = {
  id: string
  produto_id: string
  quantidade: number
  subtotal: number
}

/**
 * Mock próprio, registrado depois dos mocks de fixtures.ts (handlers de
 * page.route rodam na ordem inversa de registro): intercepta só
 * produtos/itens_orcamento e delega o resto com route.fallback().
 */
async function instalarMockItens(
  page: Page,
  produtos: ProdutoMock[],
  itens: ItemMock[],
) {
  const pedido = {
    id: PEDIDO_ID,
    padaria_id: PADARIA_ID,
    tipo_evento: 'aniversario',
    adultos: 20,
    criancas: 0,
    com_refeicao: false,
    total: itens.reduce((soma, item) => soma + item.subtotal, 0),
    nome_cliente: 'Cliente Exemplo',
    contato_cliente: '(51) 98888-7777',
    criado_em: new Date().toISOString(),
  }
  await page.route(`https://${SUPABASE_HOST}/**`, async (route) => {
    const url = new URL(route.request().url())
    const caminho = url.pathname
    if (
      caminho !== '/rest/v1/produtos' &&
      caminho !== '/rest/v1/itens_orcamento' &&
      caminho !== '/rest/v1/orcamentos' &&
      caminho !== '/rest/v1/regras_consumo'
    ) {
      return route.fallback()
    }
    if (
      caminho === '/rest/v1/regras_consumo' &&
      !url.searchParams.has('tipo_evento')
    ) {
      return route.fallback()
    }
    // O detalhe do pedido busca a regra do tipo de evento com
    // maybeSingle(): com mais de uma linha o postgrest-js devolve erro
    // PGRST116, então aqui a consulta filtrada devolve uma regra só.
    const corpo =
      caminho === '/rest/v1/produtos'
        ? produtos
        : caminho === '/rest/v1/itens_orcamento'
          ? itens
          : caminho === '/rest/v1/orcamentos'
            ? [pedido]
            : url.searchParams.has('tipo_evento')
              ? [
                  {
                    id: '44444444-4444-4444-8444-444444444401',
                    padaria_id: PADARIA_ID,
                    tipo_evento: 'aniversario',
                    rotulo: null,
                    categoria: 'salgado',
                    fator_adulto_sem_refeicao: 12,
                    fator_adulto_com_refeicao: 5,
                  },
                ]
              : []
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: {
        'access-control-allow-origin': '*',
        'content-range': '0-0/1',
      },
      body: JSON.stringify(corpo),
    })
  })
}

/** Itens do pedido do painel espelhando o cenário de conferência. */
function itensCenarioConferencia(): ItemMock[] {
  const quantidades = [1.5, 1.5, 1, 1, 2, 2, 8, 6]
  return produtosPiloto.map((produto, indice) => ({
    id: `66666666-6666-4666-8666-66666666660${indice + 1}`,
    produto_id: produto.id,
    quantidade: quantidades[indice],
    subtotal: quantidades[indice] * produto.preco,
  }))
}

async function abrirDetalhePedido(page: Page) {
  await page.goto(`/admin/pedidos/${PEDIDO_ID}`)
  await expect(
    page.getByRole('heading', { name: `Pedido ${PROTOCOLO_PEDIDO}` }),
  ).toBeVisible()
  await expect(
    page.getByRole('button', { name: 'Imprimir ou salvar em PDF' }),
  ).toBeVisible()
}

test.describe('impressão e PDF do orçamento', () => {
  test('cliente: mídia de impressão mostra só o documento, sem rolagem horizontal', async ({
    page,
  }) => {
    const protocolo = await irAteSucesso(page)

    // Na tela: botões visíveis e documento escondido.
    await expect(
      page.getByRole('button', { name: 'Imprimir ou salvar em PDF' }),
    ).toBeVisible()
    await expect(page.getByRole('button', { name: 'Baixar PDF' })).toBeVisible()
    await expect(page.locator('.documento-orcamento')).toBeHidden()

    await page.emulateMedia({ media: 'print' })

    // Botões, menus e cabeçalho do site NÃO aparecem na impressão.
    await expect(
      page.getByRole('button', { name: 'Imprimir ou salvar em PDF' }),
    ).toBeHidden()
    await expect(page.getByRole('button', { name: 'Baixar PDF' })).toBeHidden()
    await expect(page.getByRole('button', { name: 'Copiar mensagem' })).toBeHidden()
    await expect(
      page.getByRole('navigation', { name: 'Navegação principal' }),
    ).toBeHidden()
    await expect(page.getByRole('banner')).toBeHidden()
    await expect(
      page.getByRole('heading', { name: 'Orçamento enviado' }),
    ).toBeHidden()

    // O documento aparece com protocolo, itens, total e rodapé.
    const documento = page.locator('.documento-orcamento')
    await expect(documento).toBeVisible()
    await expect(documento).toContainText(`Orçamento ${protocolo}`)
    await expect(documento).toContainText('Padaria Piloto')
    for (const produto of produtosPiloto) {
      await expect(documento).toContainText(produto.nome)
    }
    await expect(documento).toContainText('Total geral')
    await expect(documento).toContainText(TOTAL_ESPERADO)
    await expect(documento).toContainText(
      'Valores estimados com base na quantidade de convidados. A padaria confirma o preço final.',
    )
    await expect(documento).toContainText('não é um contrato')

    // Sem rolagem horizontal na mídia de impressão.
    const rolagem = await page.evaluate(() => ({
      larguraDocumento: document.documentElement.scrollWidth,
      larguraJanela: window.innerWidth,
      corpo: document.body.scrollWidth,
    }))
    expect(rolagem.larguraDocumento).toBeLessThanOrEqual(rolagem.larguraJanela)
    expect(rolagem.corpo).toBeLessThanOrEqual(rolagem.larguraJanela)
  })

  test('cliente: page.pdf() A4 tem o texto do orçamento em no máximo 2 páginas', async ({
    page,
  }) => {
    const protocolo = await irAteSucesso(page)

    const pdf = await gerarPdfA4(page)
    console.log(`[impressao] PDF do cenário de conferência: ${pdf.paginas.length} página(s)`)

    expect(pdf.paginas.length).toBeGreaterThanOrEqual(1)
    expect(pdf.paginas.length).toBeLessThanOrEqual(2)
    expect(pdf.texto).toContain(`Orçamento ${protocolo}`)
    expect(pdf.texto).toContain('Padaria Piloto')
    // Nomes dos itens com acentos preservados no texto extraído.
    for (const nome of [
      'Bolinha de queijo',
      'Coxinha',
      'Beijinho',
      'Brigadeiro',
      'Bolo de chocolate',
      'Bolo de cenoura',
      'Água 1,5L',
      'Refrigerante 2L',
    ]) {
      expect(pdf.texto).toContain(nome)
    }
    expect(pdf.texto).toContain('Total geral')
    expect(pdf.texto).toContain(TOTAL_ESPERADO)
    expect(pdf.texto).toContain(
      'Valores estimados com base na quantidade de convidados.',
    )
    expect(pdf.texto).toContain('não é um contrato')
    // Nada da tela (botões/menus) vaza para o PDF.
    expect(pdf.texto).not.toContain('Imprimir ou salvar em PDF')
    expect(pdf.texto).not.toContain('Baixar PDF')
    expect(pdf.texto).not.toContain('Orçamento enviado')
  })

  test('cenário longo: 50 itens paginam, cabeçalho repete e total fica com a última linha', async ({
    page,
  }) => {
    // 50 produtos simulados (14 salgados, 14 doces, 10 bolos, 12 bebidas),
    // nomes longos com acentos; cada item R$ 10,00 -> total R$ 500,00.
    const categorias = [
      ['salgado', 14, 'Salgado artesanal de queijo coalho'],
      ['doce', 14, 'Docinho gourmet de leite ninho'],
      ['bolo', 10, 'Bolo recheado de chocolate belga'],
      ['bebida', 12, 'Bebida artesanal de maracujá'],
    ] as const
    const produtos: ProdutoMock[] = []
    const itens: ItemMock[] = []
    let numero = 0
    for (const [categoria, quantidade, nomeBase] of categorias) {
      for (let i = 0; i < quantidade; i += 1) {
        numero += 1
        const sufixo = String(numero).padStart(2, '0')
        const produtoId = `77777777-7777-4777-8777-7777777777${sufixo}`
        produtos.push({
          id: produtoId,
          padaria_id: PADARIA_ID,
          nome: `${nomeBase} nº ${sufixo}`,
          categoria,
          rendimento: 100,
          passo: 0.5,
          preco: 10,
          ativo: true,
        })
        itens.push({
          id: `88888888-8888-4888-8888-8888888888${sufixo}`,
          produto_id: produtoId,
          quantidade: 1,
          subtotal: 10,
        })
      }
    }
    expect(produtos).toHaveLength(50)

    await instalarMocksSupabase(page, { comSessao: true })
    await instalarMockItens(page, produtos, itens)
    await abrirDetalhePedido(page)
    // Último item na ordem do documento (bebidas por último).
    await expect(
      page.locator('.documento-orcamento'),
    ).toContainText('Bebida artesanal de maracujá nº 50')

    const pdf = await gerarPdfA4(page)
    console.log(`[impressao] PDF com 50 itens: ${pdf.paginas.length} página(s)`)

    // Mais de uma página e cabeçalho da tabela repetido em todas.
    expect(pdf.paginas.length).toBeGreaterThan(1)
    for (const [indice, pagina] of pdf.paginas.entries()) {
      expect(pagina, `cabeçalho da tabela na página ${indice + 1}`).toContain(
        'Valor unitário',
      )
      expect(pagina, `cabeçalho da tabela na página ${indice + 1}`).toContain(
        'Quantidade',
      )
    }

    // Total geral uma única vez, na última página, junto da última linha.
    const ultimaPagina = pdf.paginas.at(-1) as string
    expect(ultimaPagina).toContain('Bebida artesanal de maracujá nº 50')
    expect(ultimaPagina).toContain('Total geral')
    expect(ultimaPagina).toContain('R$ 500,00')
    expect(pdf.texto.match(/Total geral/g)).toHaveLength(1)
    for (const pagina of pdf.paginas.slice(0, -1)) {
      expect(pagina).not.toContain('Total geral')
    }
    // Primeiro e último itens presentes, com acentos.
    expect(pdf.texto).toContain('Salgado artesanal de queijo coalho nº 01')
    expect(pdf.texto).toContain(`Orçamento ${PROTOCOLO_PEDIDO}`)
  })

  test('painel: mídia de impressão esconde menu e navegação do painel', async ({
    page,
  }) => {
    await instalarMocksSupabase(page, { comSessao: true })
    await instalarMockItens(page, produtosPiloto, itensCenarioConferencia())
    await abrirDetalhePedido(page)

    // Na tela o documento fica escondido.
    await expect(page.locator('.documento-orcamento')).toBeHidden()

    await page.emulateMedia({ media: 'print' })

    await expect(
      page.getByRole('navigation', { name: 'Navegação administrativa' }),
    ).toBeHidden()
    await expect(page.getByRole('banner')).toBeHidden()
    await expect(page.getByRole('button', { name: 'Menu' })).toBeHidden()
    await expect(page.getByRole('button', { name: 'Sair' })).toBeHidden()
    await expect(
      page.getByRole('button', { name: 'Imprimir ou salvar em PDF' }),
    ).toBeHidden()
    await expect(page.getByRole('button', { name: 'Baixar PDF' })).toBeHidden()
    await expect(
      page.getByRole('heading', { name: `Pedido ${PROTOCOLO_PEDIDO}` }),
    ).toBeHidden()

    const documento = page.locator('.documento-orcamento')
    await expect(documento).toBeVisible()
    await expect(documento).toContainText(`Orçamento ${PROTOCOLO_PEDIDO}`)
    await expect(documento).toContainText('Cliente Exemplo')
    await expect(documento).toContainText(TOTAL_ESPERADO)
  })

  test('acessibilidade: axe nas telas com os novos botões e semântica do documento', async ({
    page,
  }, testInfo) => {
    const violacoes: string[] = []
    async function coletar(tela: string) {
      const resultado = await new AxeBuilder({ page }).analyze()
      for (const violacao of resultado.violations) {
        if (violacao.impact === 'serious' || violacao.impact === 'critical') {
          violacoes.push(
            `${tela}: ${violacao.id} (${violacao.impact}, ${violacao.nodes.length} elemento(s))`,
          )
        }
      }
    }

    // Tela de sucesso do cliente, com os dois botões novos.
    await irAteSucesso(page)
    await expect(
      page.getByRole('button', { name: 'Imprimir ou salvar em PDF' }),
    ).toBeVisible()
    await expect(page.getByRole('button', { name: 'Baixar PDF' })).toBeVisible()
    await coletar('cliente-sucesso')

    // Semântica do documento: idioma, caption e cabeçalhos de tabela.
    const documento = page.locator('.documento-orcamento')
    await expect(documento).toHaveAttribute('lang', 'pt-BR')
    await expect(documento.locator('caption')).toContainText(
      'Itens do orçamento',
    )
    await expect(documento.locator('thead th[scope="col"]')).toHaveCount(4)
    await expect(
      documento.locator('tbody th[scope="rowgroup"]').first(),
    ).toBeAttached()
    await expect(
      documento.locator('tbody th[scope="row"]').first(),
    ).toBeAttached()
    await expect(documento.locator('h1')).toHaveCount(1)

    // Detalhe do pedido no painel, com os dois botões novos.
    await instalarMockItens(page, produtosPiloto, itensCenarioConferencia())
    // Sessão simulada para o painel (mesma chave do supabase-js).
    await page.addInitScript(() => {
      const agora = Math.floor(Date.now() / 1000)
      window.localStorage.setItem(
        'sb-pedecerto-e2e-auth-token',
        JSON.stringify({
          access_token: 'access-token-ficticio-e2e',
          refresh_token: 'refresh-token-ficticio-e2e',
          token_type: 'bearer',
          expires_in: 3600,
          expires_at: agora + 3600,
          user: {
            id: '22222222-2222-4222-8222-222222222222',
            aud: 'authenticated',
            role: 'authenticated',
            email: 'dono@piloto.example',
          },
        }),
      )
    })
    await abrirDetalhePedido(page)
    await expect(page.getByRole('button', { name: 'Baixar PDF' })).toBeVisible()
    await coletar('admin-pedido-detalhe')

    if (violacoes.length > 0) {
      console.log(`[axe] violações sérias/críticas:\n${violacoes.join('\n')}`)
      await testInfo.attach('axe-impressao', {
        body: violacoes.join('\n'),
        contentType: 'text/plain',
      })
    }
    expect(violacoes).toEqual([])
  })
})

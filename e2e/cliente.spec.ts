import { readFile } from 'node:fs/promises'
import {
  conferirQuantidades,
  expect,
  instalarMocksSupabase,
  preencherAteResultado,
  produtosPiloto,
  test,
  TOTAL_APOS_AJUSTE,
} from './fixtures'

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

test.describe('cliente em /piloto', () => {
  test('fluxo completo: calcula, ajusta, salva e vê sucesso com protocolo', async ({
    page,
  }) => {
    const registro = await instalarMocksSupabase(page)

    await preencherAteResultado(page)
    await conferirQuantidades(page)

    // Ajusta uma quantidade com o botão + (0,5 cento de bolinha = +R$ 50)
    await page
      .getByRole('button', {
        name: 'Aumentar quantidade de Bolinha de queijo, Salgados',
      })
      .click()
    await expect(
      page.getByRole('spinbutton', {
        name: 'Quantidade de Bolinha de queijo',
        exact: true,
      }),
    ).toHaveValue('2')
    await expect(page.getByText(TOTAL_APOS_AJUSTE).first()).toBeVisible()

    // Envia (na UI atual o botão é "Salvar pedido")
    await page.getByRole('button', { name: 'Salvar pedido' }).click()

    await expect(
      page.getByRole('heading', { name: 'Orçamento enviado' }),
    ).toBeVisible()

    // A chamada criar_orcamento: id UUID, sem preços e sem total
    expect(registro.chamadasRpc).toHaveLength(1)
    const corpo = registro.chamadasRpc[0]
    expect(corpo.p_id).toMatch(UUID_REGEX)
    expect(corpo).toMatchObject({
      p_slug: 'piloto',
      p_tipo_evento: 'aniversario',
      p_adultos: 20,
      p_criancas: 0,
      p_com_refeicao: false,
      p_nome: 'Maria Exemplo',
      p_contato: '(51) 98888-7777',
    })
    const serializado = JSON.stringify(corpo).toLowerCase()
    for (const proibido of ['preco', 'preço', 'total', 'subtotal', 'valor']) {
      expect(serializado).not.toContain(proibido)
    }
    const itens = corpo.p_itens as { produto_id: string; quantidade: number }[]
    expect(itens).toHaveLength(produtosPiloto.length)
    for (const item of itens) {
      expect(Object.keys(item).sort()).toEqual(['produto_id', 'quantidade'])
    }
    const bolinha = itens.find(
      (item) => item.produto_id === produtosPiloto[0].id,
    )
    expect(bolinha?.quantidade).toBe(2)

    // Protocolo exibido = 8 primeiros caracteres do UUID, em maiúsculas
    const protocoloEsperado = String(corpo.p_id)
      .replace(/-/g, '')
      .slice(0, 8)
      .toUpperCase()
    await expect(
      page.getByText(`Protocolo ${protocoloEsperado}`),
    ).toBeVisible()
  })

  test('imprimir na tela de sucesso define nome de arquivo e restaura o título', async ({
    page,
  }) => {
    await instalarMocksSupabase(page)
    // Simula a janela de impressão registrando o título no momento dela.
    await page.addInitScript(() => {
      const janela = window as unknown as { __tituloImpressao?: string }
      window.print = () => {
        janela.__tituloImpressao = document.title
      }
    })

    await preencherAteResultado(page)
    await page.getByRole('button', { name: 'Salvar pedido' }).click()
    await expect(
      page.getByRole('heading', { name: 'Orçamento enviado' }),
    ).toBeVisible()

    const tituloOriginal = await page.title()
    const botao = page.getByRole('button', {
      name: 'Imprimir ou salvar em PDF',
    })
    await expect(botao).toBeVisible()
    // Documento escondido na tela, presente só para impressão.
    await expect(page.locator('.area-impressao-orcamento')).toBeHidden()
    await expect(
      page.locator('.area-impressao-orcamento'),
    ).toContainText('Bolinha de queijo')

    await botao.click()
    const tituloImpressao = await page.evaluate(
      () =>
        (window as unknown as { __tituloImpressao?: string })
          .__tituloImpressao,
    )
    expect(tituloImpressao).toMatch(
      /^Orcamento-[A-Z0-9]{8}-PadariaPiloto$/,
    )
    await expect(
      page.getByText('Abrindo a janela de impressão'),
    ).toBeAttached()

    await page.evaluate(() => window.dispatchEvent(new Event('afterprint')))
    await expect(page).toHaveTitle(tituloOriginal)
  })

  test('baixar PDF na tela de sucesso gera arquivo com nome do orçamento', async ({
    page,
  }) => {
    await instalarMocksSupabase(page)
    await preencherAteResultado(page)
    await page.getByRole('button', { name: 'Salvar pedido' }).click()
    await expect(
      page.getByRole('heading', { name: 'Orçamento enviado' }),
    ).toBeVisible()

    const botao = page.getByRole('button', { name: 'Baixar PDF' })
    await expect(botao).toBeVisible()
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      botao.click(),
    ])
    expect(download.suggestedFilename()).toMatch(
      /^Orcamento-[A-Z0-9]{8}-PadariaPiloto\.pdf$/,
    )
    const caminho = await download.path()
    expect(caminho).toBeTruthy()
    const conteudo = await readFile(caminho as string)
    expect(conteudo.subarray(0, 4).toString()).toBe('%PDF')
    expect(conteudo.length).toBeGreaterThan(1000)
    await expect(
      page.getByText(/PDF do orçamento gerado/),
    ).toBeAttached()
  })

  test('duplo clique no envio gera uma só chamada', async ({ page }) => {
    const registro = await instalarMocksSupabase(page, { rpc: 'lento' })

    await preencherAteResultado(page)
    await page.getByRole('button', { name: 'Salvar pedido' }).dblclick()

    await expect(
      page.getByRole('heading', { name: 'Orçamento enviado' }),
    ).toBeVisible()
    expect(registro.chamadasRpc).toHaveLength(1)
  })

  test('falha de rede no envio: mensagem amigável e dados preservados', async ({
    page,
  }) => {
    const registro = await instalarMocksSupabase(page, { rpc: 'falha-rede' })

    await preencherAteResultado(page)
    await conferirQuantidades(page)
    await page.getByRole('button', { name: 'Salvar pedido' }).click()

    await expect(
      page.getByRole('alert').filter({
        hasText: 'Não foi possível salvar o pedido. Tente novamente.',
      }),
    ).toBeVisible()
    expect(registro.chamadasRpc).toHaveLength(1)

    // Resultado e quantidades continuam na tela, botão liberado de novo
    await conferirQuantidades(page)
    await expect(
      page.getByRole('button', { name: 'Salvar pedido' }),
    ).toBeEnabled()

    // Nome/contato e demais dados do formulário também foram preservados
    await page.getByRole('button', { name: 'Refazer cálculo' }).click()
    await expect(page.getByLabel('Tipo de evento')).toHaveValue('aniversario')
    await page.getByRole('button', { name: 'Continuar' }).click()
    await expect(page.getByLabel('Número de adultos')).toHaveValue('20')
    await page.getByRole('button', { name: 'Continuar' }).click()
    await page.getByRole('button', { name: 'Continuar' }).click()
    await expect(page.getByLabel('Nome', { exact: true })).toHaveValue(
      'Maria Exemplo',
    )
    await expect(page.getByLabel('Contato', { exact: true })).toHaveValue(
      '(51) 98888-7777',
    )
  })

  test('link do WhatsApp com número normalizado, protocolo e total', async ({
    page,
  }) => {
    const registro = await instalarMocksSupabase(page, {
      whatsapp: '(51) 99999-1234',
    })

    await preencherAteResultado(page)
    await page
      .getByRole('button', {
        name: 'Aumentar quantidade de Bolinha de queijo, Salgados',
      })
      .click()
    await page.getByRole('button', { name: 'Salvar pedido' }).click()
    await expect(
      page.getByRole('heading', { name: 'Orçamento enviado' }),
    ).toBeVisible()

    const link = page.getByRole('link', {
      name: /Enviar para a padaria pelo WhatsApp/,
    })
    const href = await link.getAttribute('href')
    expect(href).toBeTruthy()

    const url = new URL(href!)
    expect(url.origin).toBe('https://wa.me')
    // (51) 99999-1234 normalizado para o formato internacional
    expect(url.pathname).toBe('/5551999991234')

    const mensagem = url.searchParams.get('text') ?? ''
    const protocolo = String(registro.chamadasRpc[0].p_id)
      .replace(/-/g, '')
      .slice(0, 8)
      .toUpperCase()
    expect(mensagem).toContain(`protocolo ${protocolo}`)
    expect(mensagem).toContain(`Total estimado: ${TOTAL_APOS_AJUSTE}`)
    // A mensagem vai codificada na URL (sem espaços crus)
    expect(href).not.toContain(' ')
    expect(href).toContain('%20')
  })

  test('padaria sem número válido: botão de WhatsApp não aparece', async ({
    page,
  }) => {
    await instalarMocksSupabase(page, { whatsapp: 'sem-numero' })

    await preencherAteResultado(page)
    await page.getByRole('button', { name: 'Salvar pedido' }).click()

    await expect(
      page.getByRole('heading', { name: 'Orçamento enviado' }),
    ).toBeVisible()
    await expect(
      page.getByRole('link', { name: /WhatsApp/ }),
    ).toHaveCount(0)
    await expect(
      page.getByText('A padaria responderá pelo contato que você informou.'),
    ).toBeVisible()
  })

  test('slug inexistente mostra mensagem amigável', async ({ page }) => {
    await instalarMocksSupabase(page)

    await page.goto('/padaria-que-nao-existe')

    await expect(
      page.getByRole('heading', { name: 'Padaria não encontrada' }),
    ).toBeVisible()
    await expect(
      page.getByText('Confira o link e tente novamente.'),
    ).toBeVisible()
  })
})

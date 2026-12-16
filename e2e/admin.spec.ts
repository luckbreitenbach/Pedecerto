import { expect, instalarMocksSupabase, test } from './fixtures'

test.describe('painel administrativo', () => {
  test('acessar /admin sem sessão redireciona para /admin/login', async ({
    page,
  }) => {
    await instalarMocksSupabase(page)

    await page.goto('/admin')

    await expect(page).toHaveURL(/\/admin\/login$/)
    await expect(
      page.getByRole('heading', { name: 'Acesso administrativo' }),
    ).toBeVisible()
  })

  test('login com erro mostra mensagem genérica', async ({ page }) => {
    await instalarMocksSupabase(page)

    await page.goto('/admin/login')
    await page.getByLabel('E-mail').fill('dono@piloto.example')
    await page.getByLabel('Senha', { exact: true }).fill('senha-ficticia')
    await page.getByRole('button', { name: 'Entrar' }).click()

    // Mensagem genérica: não revela se o erro foi e-mail ou senha
    await expect(page.getByRole('alert')).toHaveText(
      'E-mail ou senha incorretos',
    )
    await expect(page).toHaveURL(/\/admin\/login$/)
  })

  test('com sessão simulada, Produtos, Regras, Pedidos e Configurações carregam', async ({
    page,
  }) => {
    await instalarMocksSupabase(page, { comSessao: true })

    await page.goto('/admin/produtos')
    await expect(
      page.getByRole('heading', { name: 'Produtos', level: 1 }),
    ).toBeVisible()
    await expect(page.getByText('Bolinha de queijo')).toBeVisible()
    await expect(page.getByText('Refrigerante 2L')).toBeVisible()

    await page.goto('/admin/regras')
    await expect(
      page.getByRole('heading', { name: 'Regras de consumo', level: 1 }),
    ).toBeVisible()
    await expect(page.getByText('Aniversário').first()).toBeVisible()

    await page.goto('/admin/pedidos')
    await expect(
      page.getByRole('heading', { name: 'Pedidos', level: 1 }),
    ).toBeVisible()
    // No desktop é a tabela; no celular, o card (a tabela fica oculta)
    await expect(
      page.locator('text=Cliente Exemplo >> visible=true').first(),
    ).toBeVisible()

    await page.goto('/admin/configuracoes')
    await expect(
      page.getByRole('heading', { name: 'Configurações', level: 1 }),
    ).toBeVisible()
    await expect(page.getByLabel('Nome da padaria')).toHaveValue(
      'Padaria Piloto',
    )
  })
})

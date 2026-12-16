import type { Locator, Page } from '@playwright/test'
import {
  conferirQuantidades,
  expect,
  instalarMocksSupabase,
  test,
} from './fixtures'

/**
 * Avança o foco somente com Tab até o elemento alvo estar focado.
 * Nenhum clique de mouse é usado neste arquivo: a navegação é feita
 * com Tab e a ativação com Enter/Espaço (a digitação de valores nos
 * campos é a única outra entrada, como faria uma pessoa no teclado).
 */
async function tabAte(page: Page, alvo: Locator, maximo = 60) {
  for (let tentativa = 0; tentativa < maximo; tentativa++) {
    const focado = await alvo.evaluate(
      (elemento) => elemento === document.activeElement,
    )
    if (focado) return
    await page.keyboard.press('Tab')
  }
  await expect(alvo).toBeFocused()
}

test('formulário do cliente percorrido só com Tab, Enter e Espaço', async ({
  page,
}) => {
  await instalarMocksSupabase(page)
  await page.goto('/piloto')
  await expect(
    page.getByRole('heading', { name: 'Padaria Piloto' }),
  ).toBeVisible()

  // Etapa 1: tipo de evento + duração
  const tipoEvento = page.getByLabel('Tipo de evento')
  await tabAte(page, tipoEvento)
  await page.keyboard.press('Space')
  await page.keyboard.type('Aniversário')
  await page.keyboard.press('Enter')
  await expect(tipoEvento).toHaveValue('aniversario')

  await tabAte(page, page.getByLabel('Duração em horas'))
  await page.keyboard.type('3')

  await tabAte(page, page.getByRole('button', { name: 'Continuar' }))
  await page.keyboard.press('Enter')
  await expect(
    page.getByRole('heading', { name: 'Sobre os convidados' }),
  ).toBeVisible()

  // Etapa 2: adultos, crianças e refeição (Não já vem marcado)
  await tabAte(page, page.getByLabel('Número de adultos'))
  await page.keyboard.type('20')
  await tabAte(page, page.getByLabel('Número de crianças'))
  await page.keyboard.type('0')
  await tabAte(page, page.getByRole('radio', { name: 'Não' }))
  await page.keyboard.press('Space')
  await expect(page.getByRole('radio', { name: 'Não' })).toBeChecked()

  await tabAte(page, page.getByRole('button', { name: 'Continuar' }))
  await page.keyboard.press('Enter')
  await expect(
    page.getByRole('heading', { name: 'O que você quer incluir?' }),
  ).toBeVisible()

  // Etapa 3: itens já marcados; Tab atravessa categorias/produtos
  // até o Continuar, sem ativar nada com o mouse.
  await tabAte(page, page.getByRole('button', { name: 'Continuar' }), 80)
  await page.keyboard.press('Enter')
  await expect(
    page.getByRole('heading', { name: 'Revise seu evento' }),
  ).toBeVisible()

  // Etapa 4: nome, contato e Calcular
  await tabAte(page, page.getByLabel('Nome', { exact: true }))
  await page.keyboard.type('Maria Exemplo')
  await tabAte(page, page.getByLabel('Contato', { exact: true }))
  await page.keyboard.type('(51) 98888-7777')

  await tabAte(page, page.getByRole('button', { name: 'Calcular' }))
  await page.keyboard.press('Enter')

  await expect(
    page.getByRole('heading', { name: 'Resumo do evento' }),
  ).toBeVisible()
  await conferirQuantidades(page)
})

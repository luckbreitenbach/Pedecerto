import AxeBuilder from '@axe-core/playwright'
import type { Page, TestInfo } from '@playwright/test'
import {
  expect,
  instalarMocksSupabase,
  preencherAteResultado,
  test,
} from './fixtures'

type ViolacaoGrave = {
  tela: string
  regra: string
  impacto: string | null | undefined
  descricao: string
  elementos: string[]
}

/**
 * Roda o axe-core na tela atual e devolve as violações de impacto sério
 * ou crítico (sem falhar na hora, para o teste conseguir varrer todas
 * as telas e relatar tudo de uma vez). As violações são anexadas ao
 * relatório do teste e impressas no console.
 */
async function coletarViolacoes(
  page: Page,
  testInfo: TestInfo,
  tela: string,
): Promise<ViolacaoGrave[]> {
  const resultado = await new AxeBuilder({ page }).analyze()
  const graves = resultado.violations.filter(
    (violacao) => violacao.impact === 'serious' || violacao.impact === 'critical',
  )

  const resumo = graves.map((violacao) => ({
    tela,
    regra: violacao.id,
    impacto: violacao.impact,
    descricao: violacao.help,
    elementos: violacao.nodes.map((node) => node.target.join(' ')),
  }))
  if (resumo.length > 0) {
    console.log(
      `[axe] violações sérias/críticas em ${tela}:\n${JSON.stringify(resumo, null, 2)}`,
    )
    await testInfo.attach(`axe-${tela}`, {
      body: JSON.stringify(resumo, null, 2),
      contentType: 'application/json',
    })
  }

  return resumo
}

/** Falha listando todas as violações sérias/críticas encontradas. */
function esperarSemViolacoesGraves(violacoes: ViolacaoGrave[]) {
  expect(
    violacoes,
    `Violações sérias/críticas do axe: ${violacoes
      .map(
        (violacao) =>
          `${violacao.tela}: ${violacao.regra} (${violacao.impacto}, ${violacao.elementos.length} elemento(s))`,
      )
      .join('; ')}`,
  ).toEqual([])
}

test.describe('acessibilidade (axe-core)', () => {
  test('telas principais do cliente sem violações sérias/críticas', async ({
    page,
  }, testInfo) => {
    await instalarMocksSupabase(page)
    const violacoes: ViolacaoGrave[] = []

    await page.goto('/piloto')
    await expect(
      page.getByRole('heading', { name: 'Padaria Piloto' }),
    ).toBeVisible()
    violacoes.push(
      ...(await coletarViolacoes(page, testInfo, 'cliente-etapa-1')),
    )

    await preencherAteResultado(page)
    violacoes.push(
      ...(await coletarViolacoes(page, testInfo, 'cliente-resultado')),
    )

    await page.getByRole('button', { name: 'Salvar pedido' }).click()
    await expect(
      page.getByRole('heading', { name: 'Orçamento enviado' }),
    ).toBeVisible()
    violacoes.push(
      ...(await coletarViolacoes(page, testInfo, 'cliente-sucesso')),
    )

    esperarSemViolacoesGraves(violacoes)
  })

  test('telas principais do painel sem violações sérias/críticas', async ({
    page,
  }, testInfo) => {
    await instalarMocksSupabase(page, { comSessao: true })
    const violacoes: ViolacaoGrave[] = []

    for (const [rota, titulo] of [
      ['/admin/produtos', 'Produtos'],
      ['/admin/regras', 'Regras de consumo'],
      ['/admin/pedidos', 'Pedidos'],
      ['/admin/configuracoes', 'Configurações'],
    ] as const) {
      await page.goto(rota)
      await expect(
        page.getByRole('heading', { name: titulo, level: 1 }),
      ).toBeVisible()
      violacoes.push(
        ...(await coletarViolacoes(
          page,
          testInfo,
          `admin-${rota.split('/').at(-1)}`,
        )),
      )
    }

    esperarSemViolacoesGraves(violacoes)
  })

  test('tela de login sem violações sérias/críticas', async ({
    page,
  }, testInfo) => {
    await instalarMocksSupabase(page)

    await page.goto('/admin/login')
    await expect(
      page.getByRole('heading', { name: 'Acesso administrativo' }),
    ).toBeVisible()
    const violacoes = await coletarViolacoes(page, testInfo, 'admin-login')

    esperarSemViolacoesGraves(violacoes)
  })
})

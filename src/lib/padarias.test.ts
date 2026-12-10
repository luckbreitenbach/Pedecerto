import { describe, expect, it } from 'vitest'
import { buscarCatalogoPadaria, criarCatalogoFicticio } from './padarias'

describe('catálogo fictício', () => {
  it('retorna um catálogo completo pela rota ficticia', async () => {
    const catalogo = await buscarCatalogoPadaria('ficticia')

    expect(catalogo?.padaria.nome).toBe('Padaria Fictícia Demo')
    expect(catalogo?.produtos.length).toBeGreaterThan(0)
    expect(catalogo?.regras).toHaveLength(4)
  })

  it('não compartilha dados mutáveis entre chamadas', () => {
    const primeiro = criarCatalogoFicticio()
    primeiro.produtos[0].nome = 'Alterado'

    const segundo = criarCatalogoFicticio()

    expect(segundo.produtos[0].nome).toBe('Coxinha de frango')
  })
})

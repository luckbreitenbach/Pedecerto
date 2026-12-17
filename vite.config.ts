import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, type Plugin } from 'vitest/config'

/**
 * Embute o CSS principal no index.html.
 *
 * O CSS do Tailwind (~6,5 kB gzip) era um pedido separado que bloqueava
 * a primeira pintura da página do cliente. Embutido, o HTML cresce
 * aproximadamente o mesmo tanto que o CSS pesava, mas a pintura não
 * espera uma segunda rodada de rede. O CSS do documento de impressão
 * continua em arquivo próprio, carregado sob demanda.
 */
function embutirCssPrincipal(): Plugin {
  return {
    name: 'embutir-css-principal',
    apply: 'build',
    enforce: 'post',
    generateBundle(_opcoes, bundle) {
      const html = Object.values(bundle).find(
        (item) => item.type === 'asset' && item.fileName === 'index.html',
      )
      if (!html || html.type !== 'asset') return

      let conteudo = String(html.source)
      for (const item of Object.values(bundle)) {
        if (item.type !== 'asset' || !item.fileName.endsWith('.css')) {
          continue
        }
        const link = new RegExp(
          `<link[^>]+href="/${item.fileName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"[^>]*>`,
        )
        if (!link.test(conteudo)) continue
        conteudo = conteudo.replace(
          link,
          () => `<style>${String(item.source)}</style>`,
        )
        delete bundle[item.fileName]
      }
      html.source = conteudo
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), embutirCssPrincipal()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/@supabase')) return 'supabase'
          if (id.includes('node_modules/react-router')) return 'router'
          if (
            id.includes('node_modules/react/')
            || id.includes('node_modules/react-dom/')
          ) return 'react'
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    // Os testes ponta a ponta (Playwright) rodam com `npm run e2e`,
    // fora do Vitest e fora do build.
    exclude: ['**/node_modules/**', '**/dist/**', 'e2e/**'],
  },
})

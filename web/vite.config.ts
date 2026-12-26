import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig(({ mode }) => {
  const demo = mode === 'demo'
  return {
    plugins: [vue(), ...(demo ? [{
      name: 'ledger-demo',
      transformIndexHtml(html: string) {
        return html.replace('<title>放贷管家</title>',
          '<meta name="ledger-demo" content="temporary"><title>放贷管家 · 虚构账本体验</title>')
      }
    }] : [])],
    resolve: { alias: demo ? [{ find: /^\.\/store$/, replacement: fileURLToPath(new URL('./src/demoStore.ts', import.meta.url)) }] : [] },
    base: './',
    build: { target: 'es2022', outDir: demo ? 'demo-dist' : 'dist' }
  }
})

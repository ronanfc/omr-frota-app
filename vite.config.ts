import { readFileSync } from 'node:fs'
import { Buffer } from 'node:buffer'
import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'
import type { Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

/**
 * O CSS do app é pequeno (um único arquivo). Inline no HTML elimina a
 * requisição que bloqueia a renderização; o arquivo CSS continua no build
 * para o precache do service worker não referenciar um arquivo ausente.
 */
function inlineCss(): Plugin {
  return {
    name: 'inline-css',
    apply: 'build',
    enforce: 'post',
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        const bundle = ctx.bundle

        if (!bundle) {
          return html
        }

        for (const [fileName, output] of Object.entries(bundle)) {
          if (output.type !== 'asset' || !fileName.endsWith('.css')) {
            continue
          }

          const css =
            typeof output.source === 'string'
              ? output.source
              : Buffer.from(output.source).toString('utf8')
          const escaped = fileName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
          const link = new RegExp(`<link[^>]*href="[^"]*${escaped}"[^>]*>`)

          if (!link.test(html)) {
            continue
          }

          html = html.replace(link, `<style>${css}</style>`)
        }

        return html
      },
    },
  }
}

export default defineConfig(({ command }) => ({
  base: '/',
  plugins: [
    vue(),
    inlineCss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: [
        'apple-touch-icon.png',
        'apple-touch-icon-precomposed.png',
        'icons/favicon-32.png',
        'icons/apple-touch-icon.png',
        'icons/icon-192.png',
        'icons/icon-512.png',
        'icons/maskable-192.png',
        'icons/maskable-512.png',
        'brand/omr-logo-escura-180.webp',
        'brand/omr-logo-escura-360.webp',
        'brand/omr-logo-escura-480.webp',
        'brand/omr-logo-clara-180.webp',
        'brand/omr-logo-clara-360.webp',
        'brand/omr-logo-clara-480.webp',
      ],
      manifest: {
        name: 'OMR Frota',
        short_name: 'OMR Frota',
        description: 'Lançamento diário da frota da OMR Construções.',
        lang: 'pt-BR',
        theme_color: '#0b1120',
        background_color: '#0b1120',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        scope: '/',
        icons: [
          {
            src: 'icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'icons/apple-touch-icon.png',
            sizes: '180x180',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'icons/maskable-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'maskable',
          },
          {
            src: 'icons/maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,webp,webmanifest}'],
        globIgnores: ['**/*.css'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//],
      },
    }),
  ],
  server: {
    host: '0.0.0.0',
    port: 5174,
    // Só ao servir: o build (inclusive em CI) não precisa do certificado.
    // O service worker continua desligado no dev server; a instalação é
    // testada pelo build servido na raiz do subdomínio do PWA.
    ...(command === 'serve'
      ? {
          https: {
            key: readFileSync(
              process.env.HTTPS_KEY ?? '/certs/omr-dev-key.pem',
            ),
            cert: readFileSync(
              process.env.HTTPS_CERT ?? '/certs/omr-dev.pem',
            ),
          },
        }
      : {}),
    // Endereços aceitos pelo dev server. IPs já são aceitos por padrão; a
    // lista documenta o subdomínio local do PWA e o endereço da rede local.
    allowedHosts: [
      'localhost',
      '127.0.0.1',
      'frota.omrconstrutora.localhost',
      'omrconstrutora.localhost',
      '192.168.2.19',
    ],
    proxy: {
      // O Nginx atende em HTTPS; o container confia na CA local via
      // NODE_EXTRA_CA_CERTS (definido no compose). O certificado inclui o
      // alias interno `nginx` para a verificação TLS; o Host encaminhado é o
      // do site local porque o subdomínio do PWA agora tem server block
      // estático próprio e não atende /api.
      '/api': {
        target: 'https://nginx',
        headers: {
          Host: 'omrconstrutora.localhost',
        },
      },
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
  test: {
    environment: 'node',
    setupFiles: ['./src/test-setup.ts'],
  },
}))

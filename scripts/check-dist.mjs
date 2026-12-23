import assert from 'node:assert/strict'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const dist = resolve(raiz, 'dist')

function arquivo(caminho) {
  const completo = resolve(dist, caminho)
  assert.ok(existsSync(completo), `arquivo ausente no build: ${caminho}`)
  assert.ok(statSync(completo).size > 0, `arquivo vazio no build: ${caminho}`)
  return completo
}

function texto(caminho) {
  return readFileSync(arquivo(caminho), 'utf8')
}

for (const caminho of [
  'index.html',
  'sw.js',
  'manifest.webmanifest',
  'apple-touch-icon.png',
  'apple-touch-icon-precomposed.png',
  '.htaccess',
  'assets/.htaccess',
  'icons/favicon-32.png',
  'icons/apple-touch-icon.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/maskable-192.png',
  'icons/maskable-512.png',
  'brand/omr-logo-escura-360.webp',
  'brand/omr-logo-clara-360.webp',
]) {
  arquivo(caminho)
}

const manifest = JSON.parse(texto('manifest.webmanifest'))

assert.equal(manifest.name, 'OMR Frota')
assert.equal(manifest.short_name, 'OMR Frota')
assert.equal(manifest.start_url, '/')
assert.equal(manifest.scope, '/')

const html = texto('index.html')

assert.match(html, /href="\/icons\/favicon-32\.png"/)
assert.match(html, /var baseLogo = '\/brand\/' \+ nome/)
assert.match(html, /href="\/apple-touch-icon\.png\?v=2"/)
assert.doesNotMatch(html, /\/frota\//)

const entradasHtml = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)]
assert.ok(entradasHtml.length > 0, 'index.html deve referenciar assets da raiz')

const sw = texto('sw.js')

assert.match(sw, /precacheAndRoute/)
assert.ok(!sw.includes('/frota/'), 'sw.js não deve conter o prefixo /frota/')
assert.ok(!sw.includes('.htaccess'), 'sw.js não deve precachear .htaccess')

const apiConfigurada = process.env.VITE_API_BASE_URL?.trim().replace(/\/+$/, '')

if (apiConfigurada) {
  const js = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+\.js)"/g)]
    .map(([, caminho]) => readFileSync(resolve(dist, caminho.slice(1)), 'utf8'))
    .join('\n')

  assert.ok(
    js.includes(apiConfigurada),
    `bundle não contém VITE_API_BASE_URL configurada: ${apiConfigurada}`,
  )
}

const htaccess = texto('.htaccess')
const assetsHtaccess = texto('assets/.htaccess')

assert.match(htaccess, /AddType application\/manifest\+json \.webmanifest/)
assert.match(htaccess, /mod_deflate/)
assert.match(htaccess, /\(index\\\.html\|sw\\\.js\|manifest\\\.webmanifest\)/)
assert.match(htaccess, /no-cache/)
assert.match(assetsHtaccess, /max-age=31536000, immutable/)

console.log('Build do PWA conferido: dist/', manifest.name, manifest.start_url)

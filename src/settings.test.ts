import { afterEach, describe, expect, it, vi } from 'vitest'
import { apiBaseUrl } from './settings'

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('endereço da API', () => {
  it('usa /api/v1 quando a variável de build não foi definida', () => {
    vi.stubEnv('VITE_API_BASE_URL', '')

    expect(apiBaseUrl()).toBe('/api/v1')
  })

  it('remove a barra final de uma URL absoluta', () => {
    vi.stubEnv('VITE_API_BASE_URL', 'https://api.example.test/api/v1/')

    expect(apiBaseUrl()).toBe('https://api.example.test/api/v1')
  })

  it('aceita a API local do site no build do subdomínio', () => {
    vi.stubEnv('VITE_API_BASE_URL', 'https://omrconstrutora.localhost/api/v1/')

    expect(apiBaseUrl()).toBe('https://omrconstrutora.localhost/api/v1')
  })

  it('ignora espaços em volta do valor configurado', () => {
    vi.stubEnv(
      'VITE_API_BASE_URL',
      '  https://api.example.test/api/v1/  ',
    )

    expect(apiBaseUrl()).toBe('https://api.example.test/api/v1')
  })
})

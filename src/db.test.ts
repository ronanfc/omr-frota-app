import { describe, expect, it } from 'vitest'
import { DB_VERSION } from './db'

describe('banco local', () => {
  it('continua na versão 1: a base é nova e não há legado a migrar', () => {
    expect(DB_VERSION).toBe(1)
  })
})

import { describe, expect, it } from 'vitest'
import { AXIOM, iCount, parseMiuString, type MiuString } from './strings'

const miu = (text: string) => text as MiuString

describe('parseMiuString', () => {
  it('accepts a string made only of M, I, and U', () => {
    expect(parseMiuString('MIIU')).toEqual({ ok: true, value: 'MIIU' })
  })

  it('forgives lowercase letters and whitespace', () => {
    expect(parseMiuString('  m i iu ')).toEqual({ ok: true, value: 'MIIU' })
  })

  it('accepts strings that could never be theorems', () => {
    expect(parseMiuString('UMMI')).toEqual({ ok: true, value: 'UMMI' })
  })

  it('rejects an empty string', () => {
    const result = parseMiuString('   ')
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error.kind).toBe('empty')
  })

  it('points at the first symbol that does not belong', () => {
    const result = parseMiuString('MIXU')
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error).toMatchObject({ kind: 'illegal-symbol', symbol: 'X', position: 2 })
      expect(result.error.message).toContain('"X" (symbol 3)')
    }
  })
})

describe('iCount', () => {
  it('counts the I in the axiom', () => {
    expect(iCount(AXIOM)).toBe(1)
  })

  it("counts I's wherever they are", () => {
    expect(iCount(miu('MIUIUUII'))).toBe(4)
  })

  it('is zero for MU', () => {
    expect(iCount(miu('MU'))).toBe(0)
  })
})

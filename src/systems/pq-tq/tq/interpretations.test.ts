import { describe, expect, it } from 'vitest'
import {
  interpretationById,
  read,
  readingIsTrue,
  stringForClaim,
  stringForProduct,
} from './interpretations'
import { decide, type TqString } from './system'

const tq = (text: string) => text as TqString

const multiplication = interpretationById('multiplication')
const division = interpretationById('division')
const nonsense = interpretationById('nonsense')

describe('reading a tq string', () => {
  it('reads a theorem as multiplication', () => {
    expect(read(tq('--t---q------'), multiplication)).toBe('2 times 3 equals 6')
  })

  it('reads the same theorem as division', () => {
    expect(read(tq('--t---q------'), division)).toBe('2 equals 3 divided into 6')
  })

  it('reads the same theorem as nonsense', () => {
    expect(read(tq('-t-q-'), nonsense)).toBe('apple horse apple happy apple')
  })

  it('reads a string that is not well-formed, symbol by symbol', () => {
    expect(read(tq('--t--t--q--------'), multiplication)).toBe('2 times 2 times 2 equals 8')
  })
})

describe('whether a tq reading is true', () => {
  it('is true for a theorem', () => {
    expect(readingIsTrue(tq('--t---q------'), multiplication)).toBe(true)
    expect(readingIsTrue(tq('--t---q------'), division)).toBe(true)
  })

  it('is false for a well-formed non-theorem', () => {
    expect(readingIsTrue(tq('--t--q-----'), multiplication)).toBe(false)
  })

  it('has nothing to say under nonsense, or about a string that is not well-formed', () => {
    expect(readingIsTrue(tq('--t---q------'), nonsense)).toBeNull()
    expect(readingIsTrue(tq('--t--t--q--------'), multiplication)).toBeNull()
  })
})

describe('going from arithmetic to tq strings', () => {
  it('writes a product as a theorem', () => {
    expect(stringForProduct(2, 3)).toBe('--t---q------')
    expect(decide(stringForProduct(4, 5)).kind).toBe('theorem')
  })

  it('writes a false claim as a well-formed non-theorem', () => {
    expect(decide(stringForClaim(2, 2, 5)).kind).toBe('not-a-theorem')
  })
})

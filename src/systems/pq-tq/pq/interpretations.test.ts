import { describe, expect, it } from 'vitest'
import { decide } from './decide'
import {
  INTERPRETATIONS,
  interpretationById,
  read,
  readingIsTrue,
  stringForClaim,
  stringForSum,
} from './interpretations'
import { formString, type PqString } from './strings'

const pq = (text: string) => text as PqString

const addition = interpretationById('addition')
const subtraction = interpretationById('subtraction')
const nonsense = interpretationById('nonsense')

describe('reading a string', () => {
  it('reads a theorem as addition', () => {
    expect(read(pq('--p---q-----'), addition)).toBe('2 plus 3 equals 5')
  })

  it('reads the same theorem as subtraction', () => {
    expect(read(pq('--p---q-----'), subtraction)).toBe('2 equals 3 taken from 5')
  })

  it('reads the same theorem as nonsense', () => {
    expect(read(pq('-p-q--'), nonsense)).toBe('apple horse apple happy apple apple')
  })

  it('reads a string that is not well-formed, symbol by symbol', () => {
    expect(read(pq('--p--p--q------'), addition)).toBe('2 plus 2 plus 2 equals 6')
  })
})

describe('whether a reading is true', () => {
  it('is true for a theorem under addition and subtraction', () => {
    expect(readingIsTrue(pq('--p---q-----'), addition)).toBe(true)
    expect(readingIsTrue(pq('--p---q-----'), subtraction)).toBe(true)
  })

  it('is false for a well-formed non-theorem', () => {
    expect(readingIsTrue(pq('--p--q---'), addition)).toBe(false)
    expect(readingIsTrue(pq('--p--q---'), subtraction)).toBe(false)
  })

  it('has nothing to say under the nonsense reading', () => {
    expect(readingIsTrue(pq('--p---q-----'), nonsense)).toBeNull()
  })

  it('has nothing to say about a string that is not well-formed', () => {
    expect(readingIsTrue(pq('--p--p--q------'), addition)).toBeNull()
  })
})

describe('the isomorphism', () => {
  it('holds in both directions for every small well-formed string', () => {
    const meaningful = INTERPRETATIONS.filter((interpretation) => interpretation.id !== 'nonsense')

    for (let x = 1; x <= 6; x += 1) {
      for (let y = 1; y <= 6; y += 1) {
        for (let z = 1; z <= 13; z += 1) {
          const form = { x, y, z }
          const isTheorem = decide(formString(form)).kind === 'theorem'
          for (const interpretation of meaningful) {
            expect(interpretation.isTrue(form), `${interpretation.id} ${x} ${y} ${z}`).toBe(isTheorem)
          }
        }
      }
    }
  })
})

describe('going from arithmetic to strings', () => {
  it('writes a sum as a theorem', () => {
    expect(stringForSum(2, 3)).toBe('--p---q-----')
    expect(decide(stringForSum(4, 7)).kind).toBe('theorem')
  })

  it('writes a false claim as a well-formed non-theorem', () => {
    const claim = stringForClaim(2, 2, 5)
    expect(claim).toBe('--p--q-----')
    expect(decide(claim).kind).toBe('not-a-theorem')
  })
})

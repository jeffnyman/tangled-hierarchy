import { describe, expect, it } from 'vitest'
import { and, atom, implies, not, or, type Formula } from './formula'
import { parseFormula } from './parser'
import { atomsOf, decide, evaluate, MAX_ATOMS, truthTable } from './truth'

const P = atom('P')
const Q = atom('Q')

function formula(text: string): Formula {
  const parsed = parseFormula(text)
  if (!parsed.ok) throw new Error(parsed.error.message)
  return parsed.value
}

describe('atomsOf', () => {
  it('lists each atom once, unprimed ones first', () => {
    expect(atomsOf(formula("<<R∧P′>⊃<Q∨<P∧R>>>"))).toEqual(['P', 'Q', 'R', 'P′'])
  })
})

describe('evaluate', () => {
  const values = (p: boolean, q: boolean) => new Map([['P', p], ['Q', q]])

  it.each([
    [and(P, Q), [true, false, false, false]],
    [or(P, Q), [true, true, true, false]],
    [implies(P, Q), [true, false, true, true]],
    [not(P), [false, false, true, true]],
  ])('works out %o for every combination', (input, expected) => {
    expect([
      evaluate(input, values(true, true)),
      evaluate(input, values(true, false)),
      evaluate(input, values(false, true)),
      evaluate(input, values(false, false)),
    ]).toEqual(expected)
  })

  it('refuses to guess at an atom it was not given', () => {
    expect(() => evaluate(atom('R'), values(true, true))).toThrow(RangeError)
  })
})

describe('truthTable', () => {
  it('runs from every atom true down to every atom false', () => {
    expect(truthTable(implies(P, Q))).toEqual({
      atoms: ['P', 'Q'],
      rows: [
        { values: [true, true], result: true },
        { values: [true, false], result: false },
        { values: [false, true], result: true },
        { values: [false, false], result: true },
      ],
    })
  })
})

describe('decide', () => {
  it.each(['<P∨~P>', '<P⊃~~P>', '<<P∧Q>⊃<Q∧P>>', '<<P∧~P>⊃Q>', '<<P⊃Q>⊃<~Q⊃~P>>', '~<P∧~P>'])(
    'says %s is a theorem',
    (text) => {
      expect(decide(formula(text)).kind).toBe('theorem')
    },
  )

  it.each(['P', '~P', '<P∧~P>', '<P⊃Q>', '<<P⊃Q>⊃<Q⊃P>>'])('says %s is not a theorem', (text) => {
    expect(decide(formula(text)).kind).toBe('not-a-theorem')
  })

  it('shows a combination that makes a non-theorem come out false', () => {
    const verdict = decide(formula('<<P⊃Q>⊃<Q⊃P>>'))
    expect(verdict).toMatchObject({
      kind: 'not-a-theorem',
      counterexample: { values: [false, true], result: false },
    })
  })

  it('gives up politely when the table would be enormous', () => {
    let big: Formula = atom('P')
    for (let primes = 1; primes <= MAX_ATOMS; primes += 1) big = and(big, atom('P', primes))
    expect(decide(big)).toEqual({ kind: 'too-many-atoms', atoms: MAX_ATOMS + 1 })
  })
})

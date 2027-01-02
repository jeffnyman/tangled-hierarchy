import { describe, expect, it } from 'vitest'
import {
  and,
  atom,
  format,
  implies,
  not,
  or,
  pathsOf,
  readAloud,
  replaceAt,
  sameFormula,
  subformulaAt,
} from './formula'

const P = atom('P')
const Q = atom('Q')
const formula = implies(and(P, not(Q)), or(Q, P))

describe('paths', () => {
  it('lists every formula inside a formula, whole thing first', () => {
    expect(pathsOf(formula).map((path) => format(subformulaAt(formula, path) ?? P))).toEqual([
      '<<P∧~Q>⊃<Q∨P>>',
      '<P∧~Q>',
      'P',
      '~Q',
      'Q',
      '<Q∨P>',
      'Q',
      'P',
    ])
  })

  it('finds nothing down a path that does not exist', () => {
    expect(subformulaAt(formula, ['operand'])).toBeNull()
    expect(subformulaAt(P, ['left'])).toBeNull()
  })

  it('swaps out one part and leaves the original alone', () => {
    const replaced = replaceAt(formula, ['left', 'right', 'operand'], P)
    expect(format(replaced)).toBe('<<P∧~P>⊃<Q∨P>>')
    expect(format(formula)).toBe('<<P∧~Q>⊃<Q∨P>>')
  })

  it('replaces the whole formula for an empty path', () => {
    expect(replaceAt(formula, [], Q)).toBe(Q)
  })

  it('refuses a path that leads nowhere', () => {
    expect(() => replaceAt(P, ['left'], Q)).toThrow(RangeError)
  })
})

describe('sameFormula', () => {
  it('compares by what is written, not by identity', () => {
    expect(sameFormula(and(P, Q), and(atom('P'), atom('Q')))).toBe(true)
    expect(sameFormula(and(P, Q), and(Q, P))).toBe(false)
    expect(sameFormula(P, atom('P', 1))).toBe(false)
  })
})

describe('readAloud', () => {
  it.each([
    [P, 'P'],
    [not(P), 'not P'],
    [and(P, Q), 'P and Q'],
    [implies(P, or(Q, not(P))), 'if P then (Q or not P)'],
    [not(and(P, Q)), 'not (P and Q)'],
  ])('reads %o as "%s"', (input, sentence) => {
    expect(readAloud(input)).toBe(sentence)
  })
})

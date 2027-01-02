import { describe, expect, it } from 'vitest'
import { and, atom, format, implies, not, or } from './formula'
import { normalizeInput, parseFormula, type ParseErrorKind } from './parser'

const P = atom('P')
const Q = atom('Q')
const R = atom('R')

describe('normalizeInput', () => {
  it.each([
    ['<P->Q>', '<P⊃Q>'],
    ['<P=>Q>', '<P⊃Q>'],
    ['<P&Q>', '<P∧Q>'],
    ['<P/\\Q>', '<P∧Q>'],
    ['<P^Q>', '<P∧Q>'],
    ['<P|Q>', '<P∨Q>'],
    ['<PvQ>', '<P∨Q>'],
    ['<P\\/Q>', '<P∨Q>'],
    ['!P', '~P'],
    ["P''", 'P′′'],
    ['< p -> ~ q >', '<P⊃~Q>'],
  ])('turns %s into %s', (typed, expected) => {
    expect(normalizeInput(typed)).toBe(expected)
  })

  it('leaves the real symbols alone', () => {
    expect(normalizeInput('<<P∧Q′>⊃~<R∨P>>')).toBe('<<P∧Q′>⊃~<R∨P>>')
  })
})

describe('parseFormula', () => {
  it.each([
    ['P', P],
    ['Q′′', atom('Q', 2)],
    ['~P', not(P)],
    ['~~~R', not(not(not(R)))],
    ['<P∧Q>', and(P, Q)],
    ['<P∨Q>', or(P, Q)],
    ['<P⊃Q>', implies(P, Q)],
    ['~<P∧~Q>', not(and(P, not(Q)))],
    ['<<P⊃Q>⊃<~Q⊃~P>>', implies(implies(P, Q), implies(not(Q), not(P)))],
  ])('reads %s', (text, formula) => {
    expect(parseFormula(text)).toEqual({ ok: true, value: formula })
    expect(format(formula)).toBe(text)
  })

  it('reads keyboard shorthand as the same formula', () => {
    expect(parseFormula("<p' -> !q>")).toEqual({ ok: true, value: implies(atom('P', 1), not(Q)) })
  })

  it.each<[string, ParseErrorKind, number]>([
    ['', 'empty', 0],
    ['   ', 'empty', 0],
    ['<P∧S>', 'illegal-symbol', 3],
    ['[P]', 'square-bracket', 0],
    ['<P∧', 'unfinished', 3],
    ['<P', 'unfinished', 2],
    ['<P∧Q', 'unfinished', 4],
    ['~', 'unfinished', 1],
    ['∧P', 'expected-formula', 0],
    ['<>', 'expected-formula', 1],
    ['<P∧>', 'expected-formula', 3],
    ['′P', 'stray-prime', 0],
    ['~′', 'stray-prime', 1],
    ['<P∧Q>′', 'stray-prime', 5],
    ['P∧Q', 'missing-brackets', 1],
    ['<P∧Q>⊃R', 'missing-brackets', 5],
    ['<P>', 'expected-connective', 2],
    ['<PQ>', 'expected-connective', 2],
    ['<P~Q>', 'expected-connective', 2],
    ['<P∧Q∧R>', 'expected-close', 4],
    ['<P∧QR>', 'expected-close', 4],
    ['PQ', 'trailing', 1],
    ['<P∧Q>>', 'trailing', 5],
  ])('rejects %s as %s at symbol %i', (text, kind, position) => {
    const result = parseFormula(text)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error).toMatchObject({ kind, position })
  })

  it('explains that every connective needs its own brackets', () => {
    const result = parseFormula('P∧Q')
    if (!result.ok) {
      expect(result.error.message).toBe(
        "Every ∧ comes wrapped in angle brackets, together with the formulas on either side of it. It's <P∧Q>, never just P∧Q.",
      )
    }
  })

  it('explains how to combine three formulas', () => {
    const result = parseFormula('<P∧Q∧R>')
    if (!result.ok) expect(result.error.message).toContain('<<P∧Q>∧R> or <P∧<Q∧R>>')
  })

  it('says where square brackets do belong', () => {
    const result = parseFormula('[P]')
    if (!result.ok) expect(result.error.message).toContain('They belong to derivations')
  })
})

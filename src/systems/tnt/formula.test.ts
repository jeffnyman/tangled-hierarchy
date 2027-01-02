import { describe, expect, it } from 'vitest'
import {
  allVariables,
  format,
  formationProblem,
  formatTerm,
  freeVariables,
  isClosed,
  numeral,
  numeralValue,
  occurrencesIn,
  pathsOf,
  quantifiedVariables,
  readAloud,
  replaceAt,
  replaceOccurrences,
  subformulaAt,
  substitute,
  successor,
  variable,
  ZERO,
  and,
  equals,
  forall,
  type Formula,
} from './formula'
import { parseFormula } from './parser'

function formula(text: string): Formula {
  const parsed = parseFormula(text)
  if (!parsed.ok) throw new Error(`${text}: ${parsed.error.message}`)
  return parsed.value
}

describe('numerals', () => {
  it('writes a number as that many S’s and a 0', () => {
    expect([0, 1, 3].map((value) => formatTerm(numeral(value)))).toEqual(['0', 'S0', 'SSS0'])
  })

  it('reads a numeral back as a number, and nothing else as one', () => {
    expect(numeralValue(numeral(4))).toBe(4)
    expect(numeralValue(successor(variable('a')))).toBeNull()
  })
})

describe('free and quantified variables', () => {
  it.each([
    ['a=b', ['a', 'b'], []],
    ['∀a:a=b', ['b'], ['a']],
    ['∀a:∃b:(a+b)=c′', ['c′'], ['a', 'b']],
    ['<∀a:a=a∧b=0>', ['b'], ['a']],
    ['~∃a:Sa=0', [], ['a']],
  ])('%s', (text, free, quantified) => {
    expect(freeVariables(formula(text))).toEqual(free)
    expect(quantifiedVariables(formula(text))).toEqual(quantified)
  })

  it('tells a prime from no prime', () => {
    expect(allVariables(formula('∀a:a=a′'))).toEqual(['a′', 'a'])
  })

  it('calls a formula closed when nothing in it is free', () => {
    expect(isClosed(formula('∀a:(a+0)=a'))).toBe(true)
    expect(isClosed(formula('(a+0)=a'))).toBe(false)
  })
})

describe('substitute', () => {
  it('replaces every free appearance', () => {
    expect(format(substitute(formula('(a+a)=Sa'), 'a', numeral(1)))).toBe('(S0+S0)=SS0')
  })

  it('leaves other variables alone', () => {
    expect(format(substitute(formula('<a=b∧a′=a>'), 'a', ZERO))).toBe('<0=b∧a′=0>')
  })

  it('does not reach behind a quantifier on the same variable', () => {
    const odd = and(equals(variable('a'), ZERO), forall('a', equals(variable('a'), variable('a'))))
    expect(format(substitute(odd, 'a', ZERO))).toBe('<0=0∧∀a:a=a>')
  })
})

describe('formationProblem', () => {
  it('passes anything the parser accepted', () => {
    expect(formationProblem(formula('∀a:<a=0⊃∃b:b=Sa>'))).toBeNull()
  })

  it('catches a quantifier on a variable that is not free', () => {
    expect(formationProblem(forall('b', equals(variable('a'), ZERO)))).toContain("b doesn't appear")
    expect(formationProblem(forall('a', formula('∀a:a=a')))).toContain('already has a quantifier')
  })

  it('catches a variable that is free on one side and quantified on the other', () => {
    expect(formationProblem(and(formula('a=0'), formula('∀a:a=a')))).toContain(
      'a is free in a=0 and quantified in ∀a:a=a',
    )
  })
})

describe('getting at the formulas inside a formula', () => {
  const whole = formula('∀a:<~a=0⊃∃b:a=Sb>')

  it('lists every one', () => {
    expect(pathsOf(whole).map((path) => format(subformulaAt(whole, path) as Formula))).toEqual([
      '∀a:<~a=0⊃∃b:a=Sb>',
      '<~a=0⊃∃b:a=Sb>',
      '~a=0',
      'a=0',
      '∃b:a=Sb',
      'a=Sb',
    ])
  })

  it('swaps one out', () => {
    expect(format(replaceAt(whole, ['body', 'left'], formula('a=a')))).toBe('∀a:<a=a⊃∃b:a=Sb>')
  })

  it('has nothing at a path that goes nowhere', () => {
    expect(subformulaAt(whole, ['left'])).toBeNull()
  })
})

describe('occurrences of terms', () => {
  it('lists every term in reading order, big ones before what is inside them', () => {
    expect(occurrencesIn(formula('(S0+S0)=SS0')).map((each) => each.text)).toEqual([
      '(S0+S0)', 'S0', '0', 'S0', '0', 'SS0', 'S0', '0',
    ])
  })

  it('knows which quantifiers each one sits under', () => {
    const found = occurrencesIn(formula('<b=0∧∀a:∃c:(a+c)=b>'))
    expect(found.map((each) => [each.text, each.bound.join('')])).toEqual([
      ['b', ''], ['0', ''], ['(a+c)', 'ac'], ['a', 'ac'], ['c', 'ac'], ['b', 'ac'],
    ])
  })

  it('replaces the chosen ones and leaves the rest', () => {
    const whole = formula('(S0+S0)=SS0')
    expect(format(replaceOccurrences(whole, [1, 3], variable('b')))).toBe('(b+b)=SS0')
    expect(format(replaceOccurrences(whole, [6], variable('b')))).toBe('(S0+S0)=Sb')
    expect(format(replaceOccurrences(whole, [0, 5], variable('b')))).toBe('b=b')
    expect(format(replaceOccurrences(whole, [], variable('b')))).toBe('(S0+S0)=SS0')
  })
})

describe('readAloud', () => {
  it.each([
    ['(S0+S0)=SS0', '1 plus 1 equals 2'],
    ['~Sa=0', 'the successor of a does not equal 0'],
    ['∀a:(a+0)=a', 'for every a, a plus 0 equals a'],
    ['~∃a:(a·a)=SS0', 'it is not so that there is an a such that a times a equals 2'],
    ['∃b:(b+b)=a', 'there is a b such that b plus b equals a'],
    ['<a=0⊃(a·b)=0>', 'if a equals 0 then a times b equals 0'],
    ['((a+b)·c)=0', '(a plus b) times c equals 0'],
  ])('%s', (text, words) => {
    expect(readAloud(formula(text))).toBe(words)
  })
})

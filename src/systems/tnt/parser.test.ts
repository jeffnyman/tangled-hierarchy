import { describe, expect, it } from 'vitest'
import { format, formatTerm } from './formula'
import { normalizeInput, parseFormula, parseTerm, read } from './parser'

const message = (text: string) => {
  const parsed = parseFormula(text)
  return parsed.ok ? 'well-formed' : parsed.error.message
}

describe('normalizeInput', () => {
  it.each([
    ['Aa:Eb:b=sa', '∀a:∃b:b=Sa'],
    ['forall a: exists b: b = Sa', '∀a:∃b:b=Sa'],
    ['<a=0 -> (a*b)=0>', '<a=0⊃(a·b)=0>'],
    ['<a=0 & b=0>', '<a=0∧b=0>'],
    ['<a=0 v b=0>', '<a=0∨b=0>'],
    ['<a=0 | b=0>', '<a=0∨b=0>'],
    ["!a'=0", '~a′=0'],
    ['(a.b)=0', '(a·b)=0'],
  ])('%s becomes %s', (typed, symbols) => {
    expect(normalizeInput(typed)).toBe(symbols)
  })

  it('still ends up with ∃ when "exists" is typed a letter at a time', () => {
    let text = ''
    for (const key of 'exists') text = normalizeInput(text + key)
    expect(text).toBe('∃')
  })

  it('leaves the proper symbols alone', () => {
    expect(normalizeInput('∀a:<~Sa=0∧∃b:(a·b)=a′>')).toBe('∀a:<~Sa=0∧∃b:(a·b)=a′>')
  })
})

describe('parseTerm', () => {
  it.each(['0', 'SSS0', 'a', "b''", 'Sa', '(a+b)', 'S(a·Sb)', '((a+b)·(c+SS0))', 'SS(S0+a′)'])(
    'reads %s',
    (text) => {
      const parsed = parseTerm(text)
      expect(parsed.ok && formatTerm(parsed.value)).toBe(normalizeInput(text))
    },
  )

  it.each([
    ['a+b', 'Every + comes wrapped in parentheses'],
    ['(a+b+c)', 'Parentheses hold exactly two terms'],
    ['(a+b', 'before the parenthesis that opened at symbol 1 is closed'],
    ['(a)', 'Parentheses always hold two terms'],
    ['S', 'The string stops where there should be a term'],
    ['(a=b)', 'An equation never goes inside them'],
    ['a=b', 'a is a complete term'],
  ])('rejects %s', (text, expected) => {
    const parsed = parseTerm(text)
    expect(parsed.ok ? 'a term' : parsed.error.message).toContain(expected)
  })
})

describe('parseFormula', () => {
  it.each([
    '0=0',
    'Sa=0',
    '(a+b)=(b+a)',
    '~S0=0',
    '~~a=a',
    '<a=0∧b=0>',
    '<a=0∨~b=0>',
    '<a=b⊃Sa=Sb>',
    '∀a:~Sa=0',
    '∀a:∀b:(a+Sb)=S(a+b)',
    '~∃a:(a·a)=SS0',
    '∀a:<~a=0⊃∃b:a=Sb>',
    '<∀a:(a+0)=a∧∀a:(a·0)=0>',
    '∀a′:∃a′′:a′′=Sa′',
    '~∀c:∃b:(SS0·b)=c',
  ])('reads %s', (text) => {
    const parsed = parseFormula(text)
    expect(parsed.ok && format(parsed.value)).toBe(text)
  })

  it.each([
    ['', 'There is nothing here yet'],
    ['a=x', "The only letters for variables are a, b, c, d, and e"],
    ['a=b?', "isn't a symbol of TNT"],
    ['[a=a]', 'Square brackets are never part of a formula'],
    ['SS0', "It names a number, but it doesn't say anything"],
    ['a+b=c', 'Every + comes wrapped in parentheses'],
    ['(a+b)=c=d', 'An equation has exactly one equals sign'],
    ['a=b∧b=a', 'Every ∧ comes wrapped in angle brackets'],
    ['<a=b∧b=a', 'before the bracket that opened at symbol 1 is closed'],
    ['<a=b∧b=a∧a=a>', 'Angle brackets hold exactly two formulas'],
    ['<a=b>', 'Angle brackets always hold two formulas'],
    ['∀:a=a', 'is always followed by a variable and then a colon'],
    ['∀0:0=0', 'is always followed by a variable and then a colon'],
    ['∀a a=a', 'with a colon after the variable'],
    ['∀a:', 'stops before the formula is finished'],
    ['a=', 'The string stops where there should be a term'],
    ['=a', 'There should be a formula at symbol 1'],
    ['a=b)', 'is a complete formula, but there\'s more after it'],
    ["′a=a", 'A prime can only come right after a variable'],
    ['~', 'stops before the formula is finished'],
    ['a=~b', 'There should be a term at symbol 3'],
  ])('rejects %s', (text, expected) => {
    expect(message(text)).toContain(expected)
  })

  it('says where the trouble is', () => {
    expect(parseFormula('<a=0∧b+0=b>')).toMatchObject({ ok: false, error: { position: 6 } })
  })

  describe('the rules about variables', () => {
    it('will not quantify a variable that does not appear', () => {
      expect(message('∀b:a=a')).toContain("b doesn't appear in a=a")
    })

    it('will not quantify the same variable twice over', () => {
      expect(message('∀a:∃a:a=a')).toContain('in ∃a:a=a it already has a quantifier of its own')
    })

    it('will not join formulas where a variable is free in one and quantified in the other', () => {
      expect(message('<a=0∧∀a:a=a>')).toContain('a is free in a=0 and quantified in ∀a:a=a')
      expect(message('<∃b:b=a⊃b=0>')).toContain('b is free in b=0 and quantified in ∃b:b=a')
    })

    it('is happy with the same variable quantified separately on each side', () => {
      expect(message('<∀a:a=a∧∃a:a=0>')).toBe('well-formed')
    })

    it('treats a and a′ as different variables', () => {
      expect(message('<a=0∧∀a′:a′=a′>')).toBe('well-formed')
    })
  })
})

describe('read', () => {
  it('says whether a string is a formula, a term, or neither', () => {
    expect(read('Aa:a=a')).toMatchObject({ kind: 'formula', text: '∀a:a=a' })
    expect(read('s(a+b)')).toMatchObject({ kind: 'term', text: 'S(a+b)' })
    expect(read('(a+')).toMatchObject({ kind: 'neither' })
  })
})

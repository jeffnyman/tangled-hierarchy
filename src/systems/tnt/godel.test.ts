import { describe, expect, it } from 'vitest'
import { EXAMPLES, exampleById } from './examples'
import { format, type Formula } from './formula'
import {
  arithmoquine,
  austereNames,
  CODONS,
  decode,
  derivationStrings,
  encode,
  encodeLines,
  NUMERAL_PLACEHOLDER,
  PUNCTUATION,
  toAustere,
} from './godel'
import { parseFormula } from './parser'
import { AUSTERE_AXIOMS, AXIOMS, playAll, type Move } from './proof'
import { justify, proofPair, verify } from './verify'

function formula(text: string): Formula {
  const parsed = parseFormula(text)
  if (!parsed.ok) throw new Error(`${text}: ${parsed.error.message}`)
  return parsed.value
}

const digitsOf = (text: string) => {
  const encoded = encode(text)
  return encoded.ok ? encoded.value.digits : encoded.error.message
}

const movesOf = (id: string): readonly Move[] => exampleById(id)?.moves ?? []

function stringsOf(id: string): string[] {
  const proof = playAll(movesOf(id))
  if (!proof.ok) throw new Error(proof.error.message)
  return derivationStrings(proof.value)
}

function numberOf(strings: readonly string[]): string {
  const encoded = encodeLines(strings)
  if (!encoded.ok) throw new Error(encoded.error.message)
  return encoded.value.digits
}

describe('the codon table', () => {
  it('is the one in the book', () => {
    expect(Object.fromEntries(CODONS.map(({ symbol, codon }) => [symbol, codon]))).toEqual({
      '0': '666', S: '123', '=': '111', '+': '112', '·': '236', '(': '362', ')': '323',
      '<': '212', '>': '213', '[': '312', ']': '313', a: '262', '′': '163', '∧': '161',
      '∨': '616', '⊃': '633', '~': '223', '∃': '333', '∀': '626', ':': '636',
    })
    expect(PUNCTUATION).toBe('611')
  })

  it('never uses one codon for two things', () => {
    const all = [...CODONS.map(({ codon }) => codon), PUNCTUATION]
    expect(new Set(all).size).toBe(all.length)
  })

  it('has every codon three digits long', () => {
    expect(CODONS.every(({ codon }) => /^\d{3}$/.test(codon))).toBe(true)
  })
})

describe('encode', () => {
  it.each([
    ['0=0', '666111666'],
    ['S0=0', '123666111666'],
    ['a=a', '262111262'],
    ['∀a:~Sa=0', '626262636223123262111666'],
    ['(a+0)=a', '362262112666323111262'],
    ['<a=0⊃(a·a′)=0>', '212262111666633362262236262163323111666213'],
  ])('%s is %s', (text, digits) => {
    expect(digitsOf(text)).toBe(digits)
  })

  it('gives the number as a bigint, however long', () => {
    const encoded = encode(format(AXIOMS[4] as Formula).replace(/b/g, 'a′'))
    expect(encoded.ok && encoded.value.number).toBe(
      626262636626262163636362262236123262163323111362362262236262163323112262323n,
    )
  })

  it('numbers strings that are not well-formed just as happily', () => {
    expect(digitsOf('=0)S')).toBe('111666323123')
    expect(digitsOf('[')).toBe('312')
  })

  it('takes keyboard shorthand', () => {
    expect(digitsOf('Aa:!sa=0')).toBe(digitsOf('∀a:~Sa=0'))
  })

  it('pairs each symbol with its codon', () => {
    const encoded = encode('Sa=0')
    expect(encoded.ok && encoded.value.codons).toEqual([
      { symbol: 'S', codon: '123' },
      { symbol: 'a', codon: '262' },
      { symbol: '=', codon: '111' },
      { symbol: '0', codon: '666' },
    ])
  })

  it('has no codon for b through e, and says what to do about it', () => {
    expect(encode('b=0')).toMatchObject({ ok: false, error: { position: 0 } })
    expect(digitsOf('a=b')).toContain("There's no codon for b. The numbering is for austere TNT")
  })

  it('rejects symbols that are not TNT’s, and an empty string', () => {
    expect(digitsOf('a=x')).toContain("isn't a symbol of TNT")
    expect(digitsOf('  ')).toContain('nothing here to number')
  })
})

describe('decode', () => {
  it('reads a number back as its string', () => {
    const decoded = decode('626262636223123262111666')
    expect(decoded.ok && decoded.value.lines).toEqual(['∀a:~Sa=0'])
  })

  it('takes a bigint, and digits with spaces or commas between them', () => {
    expect(decode(123666111666n)).toMatchObject({ ok: true, value: { lines: ['S0=0'] } })
    expect(decode('123 666 111 666')).toMatchObject({ ok: true, value: { lines: ['S0=0'] } })
    expect(decode('123,666,111,666')).toMatchObject({ ok: true, value: { lines: ['S0=0'] } })
  })

  it('undoes encode for every formula in the worked examples', () => {
    for (const example of EXAMPLES) {
      const proof = playAll(example.moves)
      if (!proof.ok) throw new Error(proof.error.message)

      for (const line of proof.value.lines) {
        const austere = format(toAustere(line.formula))
        const encoded = encode(austere)
        expect(encoded.ok && decode(encoded.value.number)).toMatchObject({ ok: true, value: { lines: [austere] } })
      }
    }
  })

  it('splits at the punctuation codon', () => {
    const decoded = decode('262111262' + '611' + '666111666')
    expect(decoded.ok && decoded.value.lines).toEqual(['a=a', '0=0'])
    expect(decoded.ok && decoded.value.codons[3]).toEqual({ symbol: null, codon: '611' })
  })

  it.each([
    ['', 'There is no number here yet'],
    ['12x', 'can only have digits in it'],
    ['1236', 'This number has 4 digits'],
    ['7', 'This number has 1 digit.'],
    ['123667', 'The 2nd group of three digits is 667, and no symbol has that codon'],
    ['000', 'The 1st group of three digits is 000'],
  ])('rejects %j', (digits, message) => {
    const decoded = decode(digits)
    expect(decoded.ok ? 'decoded' : decoded.error.message).toContain(message)
  })

  it('points at the codon that is wrong', () => {
    expect(decode('666111999666')).toMatchObject({ ok: false, error: { position: 2 } })
  })
})

describe('austere TNT', () => {
  it('leaves a formula alone when a is its only letter', () => {
    expect(format(toAustere(formula('∀a:∃a′:a′=Sa')))).toBe('∀a:∃a′:a′=Sa')
  })

  it('gives each other variable the a with the fewest primes going spare', () => {
    expect(format(toAustere(formula('∀a:∀b:(a+Sb)=S(a+b)')))).toBe('∀a:∀a′:(a+Sa′)=S(a+a′)')
    expect(format(toAustere(formula('∀b:(0+b)=b')))).toBe('∀a:(0+a)=a')
    expect(format(toAustere(formula('<a′=b∧c=a>')))).toBe('<a′=a′′∧a′′′=a>')
  })

  it('never runs two variables together', () => {
    const names = austereNames(['b', 'a′′', 'c', 'a', 'd′', 'e'])
    expect(new Set(names.values()).size).toBe(6)
    expect([...names.values()].every((name) => /^a′*$/.test(name))).toBe(true)
  })
})

describe('the austere axioms', () => {
  it('are the five axioms with a′ for b', () => {
    expect(AUSTERE_AXIOMS.map(format)).toEqual([
      '∀a:~Sa=0',
      '∀a:(a+0)=a',
      '∀a:∀a′:(a+Sa′)=S(a+a′)',
      '∀a:(a·0)=0',
      '∀a:∀a′:(a·Sa′)=((a·a′)+a)',
    ])
    expect(AUSTERE_AXIOMS.map(format)).toEqual(AXIOMS.map((axiom) => format(toAustere(axiom))))
  })

  it('all have Gödel numbers', () => {
    expect(AUSTERE_AXIOMS.every((axiom) => encode(format(axiom)).ok)).toBe(true)
  })
})

describe('a derivation as strings', () => {
  it('puts a bracket by itself at each push and pop', () => {
    expect(stringsOf('zero-plus')).toEqual([
      '∀a:∀a′:(a+Sa′)=S(a+a′)',
      '∀a′:(0+Sa′)=S(0+a′)',
      '(0+Sa′)=S(0+a′)',
      '[',
      '(0+a′)=a′',
      'S(0+a′)=Sa′',
      '(0+Sa′)=S(0+a′)',
      '(0+Sa′)=Sa′',
      ']',
      '<(0+a′)=a′⊃(0+Sa′)=Sa′>',
      '∀a′:<(0+a′)=a′⊃(0+Sa′)=Sa′>',
      '∀a:(a+0)=a',
      '(0+0)=0',
      '∀a′:(0+a′)=a′',
    ])
  })

  it('closes any fantasy that was left open', () => {
    const proof = playAll([{ kind: 'push', premise: formula('a=0') }, { kind: 'add-s', line: 0 }])
    expect(proof.ok && derivationStrings(proof.value)).toEqual(['[', 'a=0', 'Sa=S0', ']'])
  })

  it('becomes one number, with 611 between the strings', () => {
    expect(numberOf(['a=a', '[', '0=0'])).toBe('262111262611312611666111666')
  })

  it('says which line could not be numbered', () => {
    expect(encodeLines(['a=a', 'b=b'])).toMatchObject({ ok: false, error: { line: 1 } })
  })
})

describe('verify', () => {
  it.each(EXAMPLES.map((example) => example.id))('accepts %s from its lines alone', (id) => {
    const strings = stringsOf(id)
    const checked = verify(strings)
    expect(checked.ok ? checked.value.lines.at(-1)?.text : checked.error.message).toBe(strings.at(-1))
  })

  it('finds a rule for every line, the same ones the derivation was built with', () => {
    const checked = verify(stringsOf('zero-plus'))
    expect(checked.ok && checked.value.lines.map((line) => line.justification.kind)).toEqual([
      'axiom', 'specification', 'specification', 'premise', 'add-s', 'carry-over', 'transitivity',
      'fantasy', 'generalization', 'axiom', 'specification', 'induction',
    ])
  })

  it('works out which term a specification put in', () => {
    const checked = verify(['∀a:∀a′:(a+Sa′)=S(a+a′)', '∀a′:((a·SS0)+Sa′)=S((a·SS0)+a′)'])
    expect(checked.ok && checked.value.lines[1]?.justification).toMatchObject({ kind: 'specification', line: 0 })
  })

  it('works out which appearances an existence replaced', () => {
    const strings = [...stringsOf('one-plus-one'), '∃a:(a+a)=SS0']
    const checked = verify(strings)
    expect(checked.ok && checked.value.lines.at(-1)?.justification).toMatchObject({
      kind: 'existence', occurrences: [1, 3], variable: 'a',
    })
    expect(verify([...stringsOf('one-plus-one'), '∃a:(a+a)=Sa']).ok).toBe(true)
    expect(verify([...stringsOf('one-plus-one'), '∃a:(S0+S0)=a']).ok).toBe(true)
    expect(verify([...stringsOf('one-plus-one'), '∃a:(a+a)=a']).ok).toBe(false)
  })

  it.each([
    [['0=0'], 0, "0=0 isn't an axiom, and no rule gets it from the lines before it"],
    [['∀a:~Sa=0', '~S0=0', 'S0=0'], 2, "S0=0 isn't an axiom"],
    [['∀a:~Sa=0', '~S0='], 1, "This isn't a well-formed formula"],
    [['['], 0, 'A [ has to be followed by a formula'],
    [['[', 'a=0', ']'], 2, 'A ] has to be followed by a formula'],
    [['[', 'a=0', ']', '<a=0⊃Sa=0>'], 3, 'Popping out of this fantasy gives <a=0⊃a=0>'],
    [[']', '<a=0⊃a=0>'], 0, "There's no fantasy to pop out of"],
    [['[', 'a=0', '∀a:a=0'], 2, "isn't an axiom, and no rule gets it"],
    [['[', 'a=0', 'Sa=S0', ']', '<a=0⊃Sa=S0>', 'Sa=S0'], 5, "isn't an axiom, and no rule gets it"],
    [['[', '∀a:∃a′:a′=Sa', '∃a′:a′=Sa′'], 2, "isn't an axiom, and no rule gets it"],
  ] as const)('rejects %j at string %d', (strings, index, message) => {
    const checked = verify(strings)
    expect(checked.ok ? 'accepted' : [checked.error.index, checked.error.message]).toEqual([
      index,
      expect.stringContaining(message),
    ])
  })

  it('lets a fantasy premise be anything well-formed, true or not', () => {
    expect(verify(['[', 'S0=0', 'SS0=S0', ']', '<S0=0⊃SS0=S0>']).ok).toBe(true)
  })
})

describe('justify', () => {
  it('has nothing to offer for a line that does not follow', () => {
    const proof = playAll(movesOf('one-plus-one'))
    expect(proof.ok && justify(proof.value, formula('(S0+S0)=SSS0'))).toBeNull()
  })

  it('finds an axiom', () => {
    expect(justify({ lines: [], scope: [], fantasies: 0 }, AXIOMS[3] as Formula)).toEqual({ kind: 'axiom', axiom: 4 })
  })
})

describe('proofPair', () => {
  const strings = stringsOf('one-plus-one')
  const derivation = numberOf(strings)
  const theorem = digitsOf('(S0+S0)=SS0')

  it('says yes to a derivation and its last line', () => {
    expect(proofPair(derivation, theorem)).toMatchObject({ isPair: true })
    expect(proofPair(BigInt(derivation), BigInt(theorem)).isPair).toBe(true)
  })

  it('says yes for every worked example', () => {
    for (const example of EXAMPLES) {
      const lines = stringsOf(example.id)
      expect(proofPair(numberOf(lines), digitsOf(lines.at(-1) ?? '')).isPair, example.id).toBe(true)
    }
  })

  it('says no when the second number is some other string', () => {
    expect(proofPair(derivation, digitsOf('(S0+0)=S0'))).toMatchObject({
      isPair: false,
      reason: expect.stringContaining('it ends with (S0+S0)=SS0'),
    })
  })

  it('says no when one digit of the derivation is changed', () => {
    // The last codon, 666 for 0, becomes 262 for a.
    const tampered = derivation.slice(0, -3) + '262'
    expect(proofPair(tampered, digitsOf('(S0+S0)=SSa'))).toMatchObject({ isPair: false, line: 6 })
  })

  it('says no to a number that is not a Gödel number at all', () => {
    expect(proofPair('12345', theorem)).toMatchObject({ isPair: false })
    expect(proofPair('999', '999').isPair).toBe(false)
  })

  it('says no to a derivation that stops inside a fantasy', () => {
    expect(proofPair(numberOf(['[', 'a=0']), digitsOf('a=0'))).toMatchObject({
      isPair: false,
      reason: expect.stringContaining('stops inside a fantasy'),
    })
  })

  it('says no to a false equation, whatever comes before it', () => {
    expect(proofPair(numberOf(['∀a:(a+0)=a', 'S0=0']), digitsOf('S0=0')).isPair).toBe(false)
  })
})

describe('arithmoquine', () => {
  it('puts the numeral for a formula’s own number in for a', () => {
    const result = arithmoquine(formula('a=S0'))
    expect(result).toMatchObject({
      ok: true,
      value: { number: 262111123666n, template: `${NUMERAL_PLACEHOLDER}=S0`, places: 1 },
    })
  })

  it('counts how long the result would be', () => {
    // a=a has the number 262,111,262. Each a becomes that many S's and a 0.
    const result = arithmoquine(formula('a=a'))
    expect(result.ok && result.value.length).toBe(1n + 2n * 262111263n)
  })

  it('leaves other variables and quantified ones alone', () => {
    const result = arithmoquine(formula('~∃a′:(a′·a′)=a'))
    expect(result.ok && result.value.template).toBe(`~∃a′:(a′·a′)=${NUMERAL_PLACEHOLDER}`)
  })

  it('needs a to be free', () => {
    const result = arithmoquine(formula('∀a:a=a'))
    expect(result.ok ? 'fine' : result.error).toContain("a isn't free in ∀a:a=a")
  })

  it('needs the formula to be in austere TNT', () => {
    const result = arithmoquine(formula('a=b'))
    expect(result.ok ? 'fine' : result.error).toContain("There's no codon for b")
  })
})

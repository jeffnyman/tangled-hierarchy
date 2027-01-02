import { describe, expect, it } from 'vitest'
import {
  addLine,
  analyze,
  applicableMoves,
  decide,
  formString,
  parsePString,
  proofOf,
  readForm,
  readingIsTrue,
  type Move,
  type PForm,
  type Proof,
  type PString,
} from './system'

const p = (text: string) => text as PString

/** Builds a derivation from a list of moves, failing loudly if one is illegal. */
function derive(...moves: Move[]): Proof {
  return moves.reduce<Proof>((proof, move) => {
    const next = addLine(proof, move)
    if (!next.ok) throw new Error(next.error.message)
    return next.value
  }, [])
}

/** Every well-formed shape whose runs of hyphens are all within a limit. */
function formsUpTo(limit: number): PForm[] {
  const forms: PForm[] = []
  for (let a = 1; a <= limit; a += 1) {
    forms.push({ kind: 'prime', z: a })
    for (let b = 1; b <= limit; b += 1) {
      forms.push({ kind: 'dnd', x: a, y: b })
      forms.push({ kind: 'df', z: a, x: b })
    }
  }
  return forms
}

/**
 * Every theorem whose runs are within a limit, found the slow and honest way:
 * start from the axioms and keep applying rules until nothing new turns up.
 */
function theoremsUpTo(limit: number): Set<string> {
  const theorems = new Set<string>(['P--'])
  const has = (form: PForm) => theorems.has(formString(form))

  for (let x = 1; x <= limit; x += 1) {
    for (let y = 1; x + y <= limit; y += 1) {
      theorems.add(formString({ kind: 'dnd', x: x + y, y: x }))
    }
  }

  for (let before = -1; before !== theorems.size; ) {
    before = theorems.size

    for (const form of formsUpTo(limit)) {
      if (!has(form)) continue

      if (form.kind === 'dnd') {
        if (form.x + form.y <= limit) theorems.add(formString({ ...form, y: form.x + form.y }))
        if (form.x === 2) theorems.add(formString({ kind: 'df', z: form.y, x: 2 }))
      } else if (form.kind === 'df') {
        if (form.x < limit && has({ kind: 'dnd', x: form.x + 1, y: form.z })) {
          theorems.add(formString({ ...form, x: form.x + 1 }))
        }
        if (form.z === form.x + 1) theorems.add(formString({ kind: 'prime', z: form.z }))
      }
    }
  }

  return theorems
}

describe('parsePString', () => {
  it('accepts a string made only of the five symbols', () => {
    expect(parsePString('-----DND--')).toEqual({ ok: true, value: '-----DND--' })
  })

  it('forgives whitespace, lowercase letters, and fancy dashes', () => {
    expect(parsePString(' \u2013\u2013\u2013 df -- ')).toEqual({ ok: true, value: '---DF--' })
  })

  it('names the symbol that does not belong, and where it is', () => {
    const result = parsePString('P--q')
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error.message).toBe(
        'The P-system has five symbols: P, D, N, F, and the hyphen. "Q" (symbol 4) isn\'t one of them.',
      )
    }
  })
})

describe('analyze and formString', () => {
  it.each<[string, PForm]>([
    ['-----DND--', { kind: 'dnd', x: 5, y: 2 }],
    ['-------DF---', { kind: 'df', z: 7, x: 3 }],
    ['P-----', { kind: 'prime', z: 5 }],
  ])('reads the shape of %s and writes it back', (text, form) => {
    expect(analyze(p(text))).toEqual({ ok: true, value: form })
    expect(formString(form)).toBe(text)
  })

  it.each([
    ['DND--', 'empty-group'],
    ['--DF', 'empty-group'],
    ['P', 'empty-group'],
    ['-----', 'no-such-shape'],
    ['--DN--', 'no-such-shape'],
    ['--DND--DND--', 'no-such-shape'],
    ['--P--', 'no-such-shape'],
    ['--FD--', 'no-such-shape'],
  ])('rejects %s as %s', (text, kind) => {
    const result = analyze(p(text))
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error.kind).toBe(kind)
  })

  it('says which side of the DND is empty', () => {
    const result = analyze(p('DND--'))
    if (!result.ok) expect(result.error.message).toContain("There's nothing before it.")
  })
})

describe('addLine', () => {
  it('builds the axiom xyDNDx from its two runs', () => {
    const proof = derive({ kind: 'dnd-axiom', x: 2, y: 3 })
    expect(proof.map((line) => line.string)).toEqual(['-----DND--'])
  })

  it('leaves the derivation it was given untouched', () => {
    const before = derive({ kind: 'dnd-axiom', x: 1, y: 1 })
    const after = addLine(before, { kind: 'rule-1', from: 0 })
    expect(before).toHaveLength(1)
    expect(after.ok && after.value).toHaveLength(2)
  })

  it('derives P--- the long way round', () => {
    const proof = derive(
      { kind: 'dnd-axiom', x: 1, y: 1 },
      { kind: 'rule-1', from: 0 },
      { kind: 'rule-2', from: 1 },
      { kind: 'rule-4', from: 2 },
    )
    expect(proof.map((line) => line.string)).toEqual(['--DND-', '--DND---', '---DF--', 'P---'])
  })

  it('uses two earlier lines at once for rule 3', () => {
    const proof = derive(
      { kind: 'dnd-axiom', x: 1, y: 1 },
      { kind: 'rule-1', from: 0 },
      { kind: 'rule-1', from: 1 },
      { kind: 'rule-2', from: 2 },
      { kind: 'dnd-axiom', x: 2, y: 1 },
      { kind: 'rule-1', from: 4 },
      { kind: 'rule-3', df: 3, dnd: 5 },
    )
    expect(proof.at(-1)?.string).toBe('-----DF---')
  })

  it('will not start a DF string from a DND string with the wrong left side', () => {
    const proof = derive({ kind: 'dnd-axiom', x: 2, y: 1 })
    const result = addLine(proof, { kind: 'rule-2', from: 0 })
    expect(result).toEqual({
      ok: false,
      error: {
        kind: 'wrong-shape',
        rule: 2,
        message: 'Rule 2 needs exactly two hyphens before the DND. ---DND-- has 3.',
      },
    })
  })

  it('says which DND string rule 3 was looking for', () => {
    const proof = derive(
      { kind: 'dnd-axiom', x: 1, y: 1 },
      { kind: 'rule-1', from: 0 },
      { kind: 'rule-1', from: 1 },
      { kind: 'rule-2', from: 2 },
    )
    const result = addLine(proof, { kind: 'rule-3', df: 3, dnd: 0 })
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error.kind).toBe('wrong-shape')
      expect(result.error.message).toContain('rule 3 needs ---DND-----')
    }
  })

  it('will not write P unless the two runs differ by exactly one', () => {
    const proof = derive(
      { kind: 'dnd-axiom', x: 1, y: 1 },
      { kind: 'rule-1', from: 0 },
      { kind: 'rule-1', from: 1 },
      { kind: 'rule-2', from: 2 },
    )
    const result = addLine(proof, { kind: 'rule-4', from: 3 })
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error.message).toBe(
        'Rule 4 needs the run before the DF to be exactly one hyphen longer than the run after it. In -----DF-- there are 5 before and 2 after.',
      )
    }
  })

  it('will not apply a rule to the wrong kind of string', () => {
    const proof = derive({ kind: 'prime-axiom' })
    for (const move of [
      { kind: 'rule-1', from: 0 },
      { kind: 'rule-2', from: 0 },
      { kind: 'rule-4', from: 0 },
      { kind: 'rule-3', df: 0, dnd: 0 },
    ] satisfies Move[]) {
      const result = addLine(proof, move)
      expect(result.ok).toBe(false)
      if (!result.ok) expect(result.error.kind).toBe('wrong-shape')
    }
  })

  it('will not point at a line that is not there', () => {
    const result = addLine([], { kind: 'rule-1', from: 0 })
    expect(result).toMatchObject({ ok: false, error: { kind: 'no-such-line' } })
  })

  it('will not add a string twice', () => {
    const proof = derive({ kind: 'prime-axiom' })
    expect(addLine(proof, { kind: 'prime-axiom' })).toEqual({
      ok: false,
      error: { kind: 'already-there', line: 0, message: "You already have P--. It's line 1." },
    })
  })
})

describe('applicableMoves', () => {
  it('has nothing to offer an empty derivation', () => {
    expect(applicableMoves([])).toEqual([])
  })

  it('lists every rule that applies, with what it would produce', () => {
    const proof = derive({ kind: 'dnd-axiom', x: 1, y: 1 }, { kind: 'rule-1', from: 0 })
    expect(applicableMoves(proof)).toEqual([
      { move: { kind: 'rule-2', from: 0 }, result: '-DF--' },
      { move: { kind: 'rule-1', from: 1 }, result: '--DND-----' },
      { move: { kind: 'rule-2', from: 1 }, result: '---DF--' },
    ])
  })

  it('offers rule 3 only when the matching pair of lines is there', () => {
    const proof = derive(
      { kind: 'dnd-axiom', x: 1, y: 1 },
      { kind: 'rule-2', from: 0 },
      { kind: 'dnd-axiom', x: 1, y: 2 },
    )
    expect(applicableMoves(proof).map((option) => option.move)).toContainEqual({
      kind: 'rule-3',
      df: 1,
      dnd: 2,
    })
  })

  it('only ever offers moves that addLine accepts', () => {
    const proof = proofOf({ kind: 'prime', z: 7 }) as Proof
    for (const { move, result } of applicableMoves(proof)) {
      const next = addLine(proof, move)
      expect(next.ok).toBe(true)
      if (next.ok) expect(next.value.at(-1)?.string).toBe(result)
    }
  })
})

describe('decide', () => {
  it.each(['-----DND--', '--DND-------', '-------DF---', '-DF-----', 'P--', 'P---', 'P-----'])(
    'says %s is a theorem',
    (text) => {
      expect(decide(p(text)).kind).toBe('theorem')
    },
  )

  it('runs rule 1 backward to show that 3 does divide 6', () => {
    const verdict = decide(p('---DND------'))
    expect(verdict).toMatchObject({ kind: 'not-a-theorem', reason: 'no-derivation' })
    if (verdict.kind === 'not-a-theorem' && verdict.reason === 'no-derivation') {
      expect(verdict.explanation).toBe(
        "Undo rule 1 once and you reach ---DND---, where it can't be undone any further. That isn't an axiom. In an axiom the run after the DND is shorter than the run before it, and here the two are the same length.",
      )
    }
  })

  it('traces a missing P string back to the DND string it needed', () => {
    const verdict = decide(p('P----'))
    if (verdict.kind === 'not-a-theorem' && verdict.reason === 'no-derivation') {
      expect(verdict.explanation).toContain('which needs ----DF---')
      expect(verdict.explanation).toContain('which needs --DND----')
      expect(verdict.explanation).toContain('you reach --DND--')
    } else {
      throw new Error('P---- should not be a theorem')
    }
  })

  it('has no way to arrive at P-', () => {
    expect(decide(p('P-'))).toMatchObject({ kind: 'not-a-theorem', reason: 'no-derivation' })
  })

  it('has no DF theorems with a single hyphen after the DF', () => {
    expect(decide(p('-----DF-'))).toMatchObject({ kind: 'not-a-theorem', reason: 'no-derivation' })
  })

  it('says a malformed string is not a theorem, and why', () => {
    expect(decide(p('--DN--'))).toMatchObject({
      kind: 'not-a-theorem',
      reason: 'not-well-formed',
      formError: { kind: 'no-such-shape' },
    })
  })

  it('agrees with an exhaustive search over every short string', () => {
    const limit = 16
    const theorems = theoremsUpTo(limit)

    for (const form of formsUpTo(limit)) {
      const string = formString(form)
      expect(decide(string).kind === 'theorem', string).toBe(theorems.has(string))
    }
  })

  it('agrees with arithmetic wherever the reading has something to say', () => {
    for (const form of formsUpTo(40)) {
      const truth = readingIsTrue(form)
      if (truth === null) continue
      expect(decide(formString(form)).kind === 'theorem', formString(form)).toBe(truth)
    }
  })

  it('proves exactly the primes', () => {
    const primes: number[] = []
    for (let z = 1; z <= 50; z += 1) {
      if (decide(formString({ kind: 'prime', z })).kind === 'theorem') primes.push(z)
    }
    expect(primes).toEqual([2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47])
  })
})

describe('proofOf', () => {
  it('derives P----- in full', () => {
    const proof = proofOf({ kind: 'prime', z: 5 }) as Proof
    expect(proof.map((line) => line.string)).toEqual([
      '--DND-',
      '--DND---',
      '--DND-----',
      '-----DF--',
      '---DND--',
      '---DND-----',
      '-----DF---',
      '----DND-',
      '----DND-----',
      '-----DF----',
      'P-----',
    ])
  })

  it('needs only the axiom for P--', () => {
    expect(proofOf({ kind: 'prime', z: 2 })).toEqual([
      { string: 'P--', form: { kind: 'prime', z: 2 }, move: { kind: 'prime-axiom' } },
    ])
  })

  it('has nothing to offer for a string that is not a theorem', () => {
    expect(proofOf({ kind: 'prime', z: 9 })).toBeNull()
    expect(proofOf({ kind: 'dnd', x: 3, y: 6 })).toBeNull()
  })

  it('finds a derivation for every short theorem, ending on that theorem', () => {
    for (const form of formsUpTo(20)) {
      const string = formString(form)
      const proof = proofOf(form)

      if (decide(string).kind === 'theorem') {
        expect(proof?.at(-1)?.string, string).toBe(string)
      } else {
        expect(proof, string).toBeNull()
      }
    }
  })

  it('only ever points back at earlier lines', () => {
    const proof = proofOf({ kind: 'prime', z: 13 }) as Proof
    proof.forEach((line, index) => {
      const sources =
        line.move.kind === 'rule-3'
          ? [line.move.df, line.move.dnd]
          : 'from' in line.move
            ? [line.move.from]
            : []
      for (const source of sources) expect(source).toBeLessThan(index)
    })
  })
})

describe('readForm', () => {
  it.each<[PForm, string]>([
    [{ kind: 'dnd', x: 5, y: 2 }, '5 does not divide 2'],
    [{ kind: 'df', z: 7, x: 3 }, '7 is divisor-free up to 3'],
    [{ kind: 'prime', z: 5 }, '5 is prime'],
  ])('reads %o as "%s"', (form, sentence) => {
    expect(readForm(form)).toBe(sentence)
  })

  it('does not call 1 prime', () => {
    expect(readingIsTrue({ kind: 'prime', z: 1 })).toBe(false)
  })
})

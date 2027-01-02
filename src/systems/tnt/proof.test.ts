import { describe, expect, it } from 'vitest'
import { EXAMPLES, exampleById, TRAPS } from './examples'
import { format, numeral, product, successor, sum, ZERO, type Formula, type Path, type Term } from './formula'
import { parseFormula, parseTerm } from './parser'
import {
  AXIOMS,
  canCarryOver,
  isTheorem,
  isUsable,
  openPremises,
  optionsFor,
  play,
  playAll,
  ruleOf,
  unusedVariables,
  type Move,
  type Proof,
} from './proof'

function formula(text: string): Formula {
  const parsed = parseFormula(text)
  if (!parsed.ok) throw new Error(`${text}: ${parsed.error.message}`)
  return parsed.value
}

function term(text: string): Term {
  const parsed = parseTerm(text)
  if (!parsed.ok) throw new Error(`${text}: ${parsed.error.message}`)
  return parsed.value
}

const push = (premise: string): Move => ({ kind: 'push', premise: formula(premise) })
const pop: Move = { kind: 'pop' }
const axiom = (number: 1 | 2 | 3 | 4 | 5): Move => ({ kind: 'axiom', axiom: number })
const specify = (line: number, replacement: string): Move => ({ kind: 'specification', line, term: term(replacement) })
const generalize = (line: number, name: string): Move => ({ kind: 'generalization', line, variable: name })

/** Plays some moves and hands back the derivation, failing the test if any is refused. */
function proofOf(...moves: Move[]): Proof {
  const proof = playAll(moves)
  if (!proof.ok) throw new Error(proof.error.message)
  return proof.value
}

const lines = (proof: Proof) => proof.lines.map((line) => line.text)
const last = (proof: Proof) => proof.lines.at(-1)?.text

/** Why a move is refused, after some others have been made. */
function refusal(moves: Move[], move: Move): string {
  const next = play(proofOf(...moves), move)
  return next.ok ? `allowed: ${last(next.value)}` : `${next.error.kind}: ${next.error.message}`
}

describe('the axioms', () => {
  it('are the five from the book', () => {
    expect(AXIOMS.map(format)).toEqual([
      '∀a:~Sa=0',
      '∀a:(a+0)=a',
      '∀a:∀b:(a+Sb)=S(a+b)',
      '∀a:(a·0)=0',
      '∀a:∀b:(a·Sb)=((a·b)+a)',
    ])
  })

  it('can be written down at any time, and are theorems', () => {
    const proof = proofOf(axiom(1), axiom(5))
    expect(lines(proof)).toEqual(['∀a:~Sa=0', '∀a:∀b:(a·Sb)=((a·b)+a)'])
    expect(proof.lines.every(isTheorem)).toBe(true)
  })

  it('can be written down inside a fantasy, where they are not theorems yet', () => {
    const proof = proofOf(push('a=0'), axiom(2))
    expect(proof.lines[1]).toMatchObject({ text: '∀a:(a+0)=a', scope: [0] })
  })
})

describe('the worked examples', () => {
  it.each(EXAMPLES.map((example) => [example.id, example] as const))('%s ends where it says', (_, example) => {
    const proof = playAll(example.moves)
    expect(proof.ok ? last(proof.value) : proof.error.message).toBe(example.goal)
    expect(proof.ok && proof.value.scope).toEqual([])
  })

  it('derives 1 plus 1 equals 2 line by line', () => {
    expect(lines(proofOf(...(exampleById('one-plus-one')?.moves ?? [])))).toEqual([
      '∀a:∀b:(a+Sb)=S(a+b)',
      '∀b:(S0+Sb)=S(S0+b)',
      '(S0+S0)=S(S0+0)',
      '∀a:(a+0)=a',
      '(S0+0)=S0',
      'S(S0+0)=SS0',
      '(S0+S0)=SS0',
    ])
  })

  it('derives the induction example line by line', () => {
    expect(lines(proofOf(...(exampleById('zero-plus')?.moves ?? [])))).toEqual([
      '∀a:∀b:(a+Sb)=S(a+b)',
      '∀b:(0+Sb)=S(0+b)',
      '(0+Sb)=S(0+b)',
      '(0+b)=b',
      'S(0+b)=Sb',
      '(0+Sb)=S(0+b)',
      '(0+Sb)=Sb',
      '<(0+b)=b⊃(0+Sb)=Sb>',
      '∀b:<(0+b)=b⊃(0+Sb)=Sb>',
      '∀a:(a+0)=a',
      '(0+0)=0',
      '∀b:(0+b)=b',
    ])
  })

  it('can derive that 2 times 2 is 4', () => {
    const two = numeral(2)
    const proof = proofOf(
      axiom(5),
      { kind: 'specification', line: 0, term: two },
      { kind: 'specification', line: 1, term: numeral(1) }, // (SS0·SS0)=((SS0·S0)+SS0)
      { kind: 'specification', line: 1, term: ZERO }, // (SS0·S0)=((SS0·0)+SS0)
      axiom(4),
      { kind: 'specification', line: 4, term: two }, // (SS0·0)=0
      axiom(3),
      { kind: 'specification', line: 6, term: product(two, ZERO) },
      { kind: 'specification', line: 7, term: numeral(1) }, // ((SS0·0)+SS0)=S((SS0·0)+S0)
      { kind: 'specification', line: 7, term: ZERO }, // ((SS0·0)+S0)=S((SS0·0)+0)
      axiom(2),
      { kind: 'specification', line: 10, term: product(two, ZERO) }, // ((SS0·0)+0)=(SS0·0)
      { kind: 'transitivity', first: 11, second: 5 }, // ((SS0·0)+0)=0
      { kind: 'add-s', line: 12 },
      { kind: 'transitivity', first: 9, second: 13 }, // ((SS0·0)+S0)=S0
      { kind: 'add-s', line: 14 },
      { kind: 'transitivity', first: 8, second: 15 }, // ((SS0·0)+SS0)=SS0
      { kind: 'transitivity', first: 3, second: 16 }, // (SS0·S0)=SS0
    )
    expect(last(proof)).toBe('(SS0·S0)=SS0')
  })
})

describe('the traps', () => {
  it.each(TRAPS.map((trap) => [trap.id, trap] as const))('%s is refused', (_, trap) => {
    expect(play(proofOf(...trap.moves), trap.move).ok).toBe(false)
  })

  it('are refused for the three different reasons', () => {
    const kinds = TRAPS.map((trap) => {
      const played = play(proofOf(...trap.moves), trap.move)
      return played.ok ? 'allowed' : played.error.kind
    })
    expect(kinds).toEqual(['would-be-captured', 'free-in-premise', 'term-not-free'])
  })
})

describe('specification', () => {
  it('strips the quantifier and leaves the variable when that is the term put in', () => {
    expect(last(proofOf(axiom(2), specify(0, 'a')))).toBe('(a+0)=a')
  })

  it('puts a term in for every appearance of the variable', () => {
    expect(last(proofOf(axiom(2), specify(0, '(b·SS0)')))).toBe('((b·SS0)+0)=(b·SS0)')
  })

  it('only takes off the outermost quantifier', () => {
    expect(last(proofOf(axiom(3), specify(0, 'b′')))).toBe('∀b:(b′+Sb)=S(b′+b)')
  })

  it('needs the quantifier to be at the very front', () => {
    expect(refusal([axiom(1), { kind: 'rewrite', rule: 'interchange', direction: 'forward', line: 0, path: [] }], specify(1, '0'))).toContain(
      "wrong-shape: The rule of specification needs a line that starts with ∀",
    )
    expect(refusal([push('<0=0∧∀a:a=a>')], specify(0, '0'))).toContain('wrong-shape')
  })

  it('will not work on ∃', () => {
    expect(refusal([push('∃a:a=0')], specify(0, '0'))).toContain('wrong-shape')
  })

  describe('the restriction on the term', () => {
    it('refuses a term containing a variable that is quantified in what follows', () => {
      // "Every number has something different from it" must not turn into
      // "there is a b different from itself."
      expect(refusal([push('∀a:∃b:~a=b')], specify(0, 'b'))).toContain(
        'would-be-captured: The term b contains b, and that variable is quantified in ∃b:~a=b',
      )
    })

    it('refuses it however deep in the term the variable is', () => {
      expect(refusal([axiom(3)], specify(0, 'S(0+Sb)'))).toContain('would-be-captured')
    })

    it('refuses it however deep in the formula the quantifier is', () => {
      expect(refusal([push('∀a:<a=0⊃~∃c:∀b:(c+b)=a>')], specify(0, '(b+c)'))).toContain(
        'The term (b+c) contains b and c, and those variables are quantified',
      )
    })

    it('allows a variable that is not quantified there, including the one being replaced', () => {
      expect(last(proofOf(push('∀a:∃b:~a=b'), specify(0, 'Sc')))).toBe('∃b:~Sc=b')
      expect(last(proofOf(push('∀a:∃b:~a=b'), specify(0, 'Sa')))).toBe('∃b:~Sa=b')
    })

    it('tells a′ from a', () => {
      expect(last(proofOf(push('∀a:∃b:~a=b'), specify(0, 'b′')))).toBe('∃b:~b′=b')
    })

    it('allows the variable once its quantifier has been stripped too', () => {
      expect(last(proofOf(axiom(3), specify(0, 'a'), specify(1, 'a')))).toBe('(a+Sa)=S(a+a)')
    })
  })
})

describe('generalization', () => {
  it('puts ∀ and the variable in front', () => {
    expect(last(proofOf(axiom(2), specify(0, 'b'), generalize(1, 'b')))).toBe('∀b:(b+0)=b')
  })

  it('works on one free variable and leaves another free', () => {
    expect(last(proofOf(axiom(3), specify(0, 'a'), specify(1, 'b'), generalize(2, 'b')))).toBe(
      '∀b:(a+Sb)=S(a+b)',
    )
  })

  it('needs the variable to be free in the line', () => {
    expect(refusal([axiom(2)], generalize(0, 'a'))).toContain('variable-not-free: You can only generalize on a variable that is free in the line, and in ∀a:(a+0)=a the variable a already has a quantifier')
    expect(refusal([axiom(2), specify(0, 'a')], generalize(1, 'c'))).toContain("c doesn't appear in (a+0)=a")
  })

  describe('the restriction inside a fantasy', () => {
    it('refuses to generalize the premise itself', () => {
      expect(refusal([push('a=0')], generalize(0, 'a'))).toContain(
        'free-in-premise: No generalizing on a here. You\'re inside a fantasy whose premise, a=0 on line 1, has a free in it',
      )
    })

    it('refuses on a line derived from the premise', () => {
      expect(refusal([push('a=0'), { kind: 'add-s', line: 0 }], generalize(1, 'a'))).toContain('free-in-premise')
    })

    it('refuses on a line that has nothing to do with the premise, as long as the variable is free in it', () => {
      // The rule is about the variable, not about where the line came from.
      expect(refusal([push('a=0'), axiom(2), specify(1, 'a')], generalize(2, 'a'))).toContain('free-in-premise')
    })

    it('refuses on a line carried in from outside', () => {
      expect(
        refusal([axiom(2), specify(0, 'a'), push('a=0'), { kind: 'carry-over', line: 1 }], generalize(3, 'a')),
      ).toContain('free-in-premise')
    })

    it('allows a variable the premise does not mention', () => {
      expect(last(proofOf(push('a=0'), axiom(2), specify(1, 'b'), generalize(2, 'b')))).toBe('∀b:(b+0)=b')
    })

    it('allows a variable the premise only quantifies', () => {
      expect(last(proofOf(push('∀a:a=0'), specify(0, 'a'), generalize(1, 'a')))).toBe('∀a:a=0')
    })

    it('refuses because of an outer fantasy as well as the innermost one', () => {
      expect(refusal([push('a=0'), push('b=0'), { kind: 'carry-over', line: 0 }], generalize(2, 'a'))).toContain(
        'premise, a=0 on line 1',
      )
      expect(refusal([push('a=0'), push('b=0')], generalize(1, 'b'))).toContain('premise, b=0 on line 2')
    })

    it('lifts the restriction once the fantasy is popped', () => {
      expect(last(proofOf(push('a=0'), { kind: 'add-s', line: 0 }, pop, generalize(2, 'a')))).toBe(
        '∀a:<a=0⊃Sa=S0>',
      )
    })

    it('still applies for the outer fantasy after an inner one is popped', () => {
      const moves = [push('a=0'), push('b=0'), { kind: 'carry-over', line: 0 } as const, pop]
      expect(refusal(moves, generalize(3, 'a'))).toContain('free-in-premise')
      expect(last(proofOf(...moves, generalize(3, 'b')))).toBe('∀b:<b=0⊃a=0>')
    })

    it('is not fooled by a closed fantasy earlier in the derivation', () => {
      expect(last(proofOf(push('a=0'), pop, axiom(2), specify(2, 'a'), generalize(3, 'a')))).toBe('∀a:(a+0)=a')
    })

    it('blocks the derivation that would prove every number is 0', () => {
      // a=0, then "for every a, a=0," then pop and specify: <a=0⊃S0=0> and so on.
      const moves: Move[] = [push('a=0')]
      expect(refusal(moves, generalize(0, 'a'))).toContain('free-in-premise')
      expect(optionsFor(proofOf(...moves), 0).some((option) => option.move.kind === 'generalization')).toBe(false)
    })
  })
})

describe('interchange', () => {
  const forward = (line: number, path: Path = []): Move => ({
    kind: 'rewrite', rule: 'interchange', direction: 'forward', line, path,
  })
  const backward = (line: number): Move => ({ kind: 'rewrite', rule: 'interchange', direction: 'backward', line, path: [] })

  it('turns ∀u:~ into ~∃u: and back', () => {
    const proof = proofOf(axiom(1), forward(0), backward(1))
    expect(lines(proof)).toEqual(['∀a:~Sa=0', '~∃a:Sa=0', '∀a:~Sa=0'])
  })

  it('works on a part of a line', () => {
    expect(last(proofOf(push('<0=0∧∀b:~∀a:~a=b>'), forward(0, ['right', 'body', 'operand'])))).toBe(
      '<0=0∧∀b:~~∃a:a=b>',
    )
  })

  it('needs the tilde right after the quantifier', () => {
    expect(refusal([axiom(2)], forward(0))).toContain('needs the shape ∀u:~x')
    expect(refusal([push('~∀a:a=0')], backward(0))).toContain('needs the shape ~∃u:x')
  })

  it('keeps the variable it found', () => {
    expect(last(proofOf(push('~∃c′:c′=Sc′'), backward(0)))).toBe('∀c′:~c′=Sc′')
  })
})

describe('existence', () => {
  const exist = (line: number, occurrences: number[], name: string): Move => ({
    kind: 'existence', line, occurrences, variable: name,
  })
  const onePlusOne = [...(exampleById('one-plus-one')?.moves ?? [])]

  it('replaces the chosen appearances of a term and quantifies the new variable', () => {
    expect(last(proofOf(...onePlusOne, exist(6, [1, 3], 'b')))).toBe('∃b:(b+b)=SS0')
    expect(last(proofOf(...onePlusOne, exist(6, [1, 3, 6], 'b')))).toBe('∃b:(b+b)=Sb')
    expect(last(proofOf(...onePlusOne, exist(6, [5], 'e′')))).toBe('∃e′:(S0+S0)=e′')
  })

  it('can replace a term that has free variables in it', () => {
    expect(last(proofOf(axiom(2), specify(0, 'a'), exist(1, [0], 'b')))).toBe('∃b:b=a')
  })

  it('can reach under a quantifier for a term with no variables', () => {
    expect(last(proofOf(axiom(2), exist(0, [2], 'b')))).toBe('∃b:∀a:(a+b)=a')
  })

  it('needs something to replace', () => {
    expect(refusal(onePlusOne, exist(6, [], 'b'))).toContain('no-such-part')
    expect(refusal(onePlusOne, exist(6, [99], 'b'))).toContain('no-such-part')
  })

  it('will not replace two different terms at once', () => {
    expect(refusal(onePlusOne, exist(6, [1, 2], 'b'))).toContain('one and the same term')
  })

  it('refuses a variable that already appears in the line, free or quantified', () => {
    expect(refusal([axiom(2), specify(0, 'a')], exist(1, [2], 'a'))).toContain(
      'variable-in-use: The variable you bring in has to be one that doesn\'t already appear in the line, and a appears in (a+0)=a',
    )
    expect(refusal([axiom(2)], exist(0, [2], 'a'))).toContain('variable-in-use')
  })

  it('refuses a term whose variable is governed by a quantifier where it sits', () => {
    // From "for every a, a+0 is a," it doesn't follow that there's one b every a equals.
    expect(refusal([axiom(2)], exist(0, [3], 'b'))).toContain(
      'term-not-free: The term a contains a, which is governed by a quantifier where the term sits',
    )
    expect(refusal([axiom(2)], exist(0, [0], 'b'))).toContain('The term (a+0) contains a')
  })

  it('replaces a free term on both sides of a connective, past quantifiers on other variables', () => {
    const moves = [push('<Sa=0∧∃b:∀c:(b+c)=Sa>')]
    expect(last(proofOf(...moves, exist(0, [0, 6], 'd')))).toBe('∃d:<d=0∧∃b:∀c:(b+c)=d>')
    expect(refusal(moves, exist(0, [3], 'd'))).toContain('The term (b+c) contains b and c, which are governed')
  })

  it('treats a and a′ as different', () => {
    expect(last(proofOf(axiom(2), specify(0, 'a'), exist(1, [2], 'a′')))).toBe('∃a′:(a+a′)=a')
  })
})

describe('equality and successorship', () => {
  it('turns an equation around', () => {
    expect(last(proofOf(axiom(2), specify(0, 'S0'), { kind: 'symmetry', line: 1 }))).toBe('S0=(S0+0)')
  })

  it('chains two equations through a shared middle', () => {
    expect(refusal([push('a=b'), push('c=d')], { kind: 'transitivity', first: 0, second: 1 })).toContain(
      'needs-carry-over',
    )
    expect(
      refusal([push('<a=b∧c=d>'), { kind: 'separation', line: 0, side: 'left' }, { kind: 'separation', line: 0, side: 'right' }], {
        kind: 'transitivity', first: 1, second: 2,
      }),
    ).toContain('Line 2 ends with b, and line 3 starts with c')
  })

  it('adds and drops S on both sides', () => {
    const proof = proofOf(push('Sa=Sb'), { kind: 'drop-s', line: 0 }, { kind: 'add-s', line: 1 })
    expect(lines(proof)).toEqual(['Sa=Sb', 'a=b', 'Sa=Sb'])
  })

  it('will not drop an S that is only on one side', () => {
    expect(refusal([push('Sa=0')], { kind: 'drop-s', line: 0 })).toContain('an S at the front of both sides')
  })

  it.each([
    ['symmetry', { kind: 'symmetry', line: 0 }],
    ['add-s', { kind: 'add-s', line: 0 }],
    ['drop-s', { kind: 'drop-s', line: 0 }],
    ['transitivity', { kind: 'transitivity', first: 0, second: 0 }],
  ] as const)('%s only works on a bare equation, never behind a quantifier', (_, move) => {
    expect(refusal([axiom(2)], move)).toContain('wrong-shape')
  })
})

describe('induction', () => {
  const zeroPlus = [...(exampleById('zero-plus')?.moves ?? [])].slice(0, -1)

  it('gives ∀u:X from the step and the first case', () => {
    expect(last(proofOf(...zeroPlus, { kind: 'induction', step: 8, base: 10 }))).toBe('∀b:(0+b)=b')
  })

  it('needs the step to have the right shape', () => {
    expect(refusal(zeroPlus, { kind: 'induction', step: 9, base: 10 })).toContain('needs a line of the shape ∀u:<X{u}⊃X{Su/u}>')
  })

  it('needs the part after the ⊃ to be the part before it with Su for u', () => {
    expect(refusal([push('∀a:<a=a⊃a=a>'), push('0=0')], { kind: 'induction', step: 0, base: 1 })).toContain('needs-carry-over')
    expect(
      refusal(
        [push('<∀a:<a=a⊃SSa=SSa>∧0=0>'), { kind: 'separation', line: 0, side: 'left' }, { kind: 'separation', line: 0, side: 'right' }],
        { kind: 'induction', step: 1, base: 2 },
      ),
    ).toContain('That would be Sa=Sa, and what\'s there is SSa=SSa')
  })

  it('needs the right first case', () => {
    expect(refusal(zeroPlus, { kind: 'induction', step: 8, base: 9 })).toContain(
      'which is (0+0)=0. Line 10 is ∀a:(a+0)=a',
    )
  })

  it('needs the variable to be free in the statement being proved', () => {
    expect(
      refusal(
        [push('<∀a:<0=0⊃a=a>∧0=0>'), { kind: 'separation', line: 0, side: 'left' }, { kind: 'separation', line: 0, side: 'right' }],
        { kind: 'induction', step: 1, base: 2 },
      ),
    ).toContain("a isn't free in it")
  })

  it('leaves other free variables as they are', () => {
    const proof = proofOf(
      push('<∀b:<(a+b)=c⊃(a+Sb)=c>∧(a+0)=c>'),
      { kind: 'separation', line: 0, side: 'left' },
      { kind: 'separation', line: 0, side: 'right' },
      { kind: 'induction', step: 1, base: 2 },
    )
    expect(last(proof)).toBe('∀b:(a+b)=c')
  })
})

describe('the rules carried over from the Propositional Calculus', () => {
  it('still work, on formulas with quantifiers in them', () => {
    const proof = proofOf(
      axiom(1),
      axiom(2),
      { kind: 'joining', left: 0, right: 1 },
      { kind: 'separation', line: 2, side: 'right' },
      { kind: 'rewrite', rule: 'double-tilde', direction: 'forward', line: 0, path: ['body'] },
      { kind: 'rewrite', rule: 'double-tilde', direction: 'backward', line: 4, path: ['body'] },
    )
    expect(lines(proof).slice(2)).toEqual(['<∀a:~Sa=0∧∀a:(a+0)=a>', '∀a:(a+0)=a', '∀a:~~~Sa=0', '∀a:~Sa=0'])
  })

  it('detaches', () => {
    const proof = proofOf(push('a=0'), { kind: 'add-s', line: 0 }, pop, push('a=0'), { kind: 'carry-over', line: 2 }, {
      kind: 'detachment', premise: 3, implication: 4,
    })
    expect(last(proof)).toBe('Sa=S0')
  })

  it('refuses to join lines when the result would not be well-formed', () => {
    expect(refusal([axiom(2), specify(0, 'a')], { kind: 'joining', left: 0, right: 1 })).toContain(
      "not-well-formed: That would give <∀a:(a+0)=a∧(a+0)=a>, which isn't well-formed",
    )
  })

  it('refuses to pop when the result would not be well-formed', () => {
    expect(refusal([push('a=0'), axiom(2)], pop)).toContain(
      "not-well-formed: That would give <a=0⊃∀a:(a+0)=a>, which isn't well-formed",
    )
  })

  it('keeps what happens in a fantasy inside it', () => {
    const proof = proofOf(push('a=0'), { kind: 'add-s', line: 0 }, pop)
    expect([0, 1, 2].map((index) => isUsable(proof, index))).toEqual([false, false, true])
    expect(refusal([push('a=0'), { kind: 'add-s', line: 0 }, pop], { kind: 'symmetry', line: 1 })).toContain('fantasy-closed')
  })

  it('marks only lines outside every fantasy as theorems', () => {
    const proof = proofOf(axiom(1), push('a=0'), pop)
    expect(proof.lines.map(isTheorem)).toEqual([true, false, true])
  })

  it('knows which lines carry-over can reach', () => {
    const proof = proofOf(axiom(1), push('a=0'))
    expect([canCarryOver(proof, 0), canCarryOver(proof, 1)]).toEqual([true, false])
  })

  it('will not pop when there is nothing to pop out of', () => {
    expect(refusal([], pop)).toContain('no-fantasy-open')
  })
})

describe('openPremises', () => {
  it('finds the premise of each fantasy that is still open', () => {
    const proof = proofOf(push('a=0'), pop, push('b=0'), axiom(1), push('c=0'))
    expect(openPremises(proof).map(({ index, line }) => [index, line.text])).toEqual([
      [2, 'b=0'],
      [4, 'c=0'],
    ])
  })
})

describe('optionsFor', () => {
  const names = (proof: Proof, index: number) =>
    optionsFor(proof, index).map((option) => `${ruleOf(option.move)}: ${option.result}`)

  it('offers what can be done with an axiom', () => {
    expect(names(proofOf(axiom(1)), 0)).toEqual([
      'specification: ~Sa=0',
      'double-tilde: ~~∀a:~Sa=0',
      'double-tilde: ∀a:~~~Sa=0',
      'interchange: ~∃a:Sa=0',
      'joining: <∀a:~Sa=0∧∀a:~Sa=0>',
    ])
  })

  it('offers generalization for each free variable, and equality rules for an equation', () => {
    const offered = names(proofOf(axiom(3), specify(0, 'a'), specify(1, 'b')), 2)
    expect(offered).toContain('generalization: ∀a:(a+Sb)=S(a+b)')
    expect(offered).toContain('generalization: ∀b:(a+Sb)=S(a+b)')
    expect(offered).toContain('symmetry: S(a+b)=(a+Sb)')
    expect(offered).toContain('add-s: S(a+Sb)=SS(a+b)')
  })

  it('offers induction when both halves are there', () => {
    const moves = [...(exampleById('zero-plus')?.moves ?? [])].slice(0, -1)
    expect(names(proofOf(...moves), 8)).toContain('induction: ∀b:(0+b)=b')
    expect(names(proofOf(...moves), 10)).toContain('induction: ∀b:(0+b)=b')
  })

  it('never offers anything the checker would refuse', () => {
    for (const example of EXAMPLES) {
      const proof = proofOf(...example.moves)
      proof.lines.forEach((_, index) => {
        for (const option of optionsFor(proof, index)) {
          const played = play(proof, option.move)
          expect(played.ok && last(played.value)).toBe(option.result)
        }
      })
    }
  })

  it('offers only carry-over for a line outside the current fantasy, and nothing for a closed one', () => {
    const proof = proofOf(axiom(1), push('a=0'), pop, push('b=0'))
    expect(names(proof, 0)).toEqual(['carry-over: ∀a:~Sa=0'])
    expect(names(proof, 1)).toEqual([])
  })
})

describe('unusedVariables', () => {
  it('skips the ones a line already uses, and moves on to primes', () => {
    expect(unusedVariables(formula('∀a:∃c:(a+c)=b'), 4)).toEqual(['d', 'e', 'a′', 'b′'])
  })
})

describe('soundness, on what can be checked', () => {
  /** Works out a closed term. */
  const value = (t: Term): number => {
    switch (t.kind) {
      case 'zero': return 0
      case 'successor': return value(t.of) + 1
      case 'sum': return value(t.left) + value(t.right)
      case 'product': return value(t.left) * value(t.right)
      case 'variable': throw new Error('not closed')
    }
  }

  it('only ever derives true equations between numerals from the axioms', () => {
    // Every pair of small numbers, put into the addition and multiplication axioms.
    for (let m = 0; m <= 3; m += 1) {
      for (let n = 0; n <= 3; n += 1) {
        for (const [number, build] of [[3, sum], [5, product]] as const) {
          const proof = proofOf(axiom(number), { kind: 'specification', line: 0, term: numeral(m) }, {
            kind: 'specification', line: 1, term: numeral(n),
          })
          const line = proof.lines[2]?.formula
          if (line?.kind !== 'equals') throw new Error('expected an equation')
          expect(value(line.left)).toBe(value(line.right))
          expect(value(line.left)).toBe(value(build(numeral(m), successor(numeral(n)))))
        }
      }
    }
  })

})

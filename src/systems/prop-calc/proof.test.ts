import { describe, expect, it } from 'vitest'
import { EXAMPLES } from './examples'
import { and, atom, format, implies, not, or, type Formula } from './formula'
import { parseFormula } from './parser'
import {
  canCarryOver,
  EMPTY_PROOF,
  isTheorem,
  isUsable,
  optionsFor,
  play,
  playAll,
  rewrite,
  type Move,
  type Proof,
} from './proof'
import { decide } from './truth'

const P = atom('P')
const Q = atom('Q')

function formula(text: string): Formula {
  const parsed = parseFormula(text)
  if (!parsed.ok) throw new Error(parsed.error.message)
  return parsed.value
}

const push = (text: string): Move => ({ kind: 'push', premise: formula(text) })
const pop: Move = { kind: 'pop' }

function derive(...moves: Move[]): Proof {
  const proof = playAll(moves)
  if (!proof.ok) throw new Error(proof.error.message)
  return proof.value
}

const texts = (proof: Proof) => proof.lines.map((line) => line.text)

describe('rewrite', () => {
  it.each<[Parameters<typeof rewrite>[1], string, string]>([
    ['double-tilde', 'P', '~~P'],
    ['contrapositive', '<P⊃Q>', '<~Q⊃~P>'],
    ['de-morgan', '<~P∧~Q>', '~<P∨Q>'],
    ['switcheroo', '<P∨Q>', '<~P⊃Q>'],
  ])('%s turns %s into %s, and back again', (rule, before, after) => {
    expect(format(rewrite(formula(before), rule, 'forward') as Formula)).toBe(after)
    expect(format(rewrite(formula(after), rule, 'backward') as Formula)).toBe(before)
  })

  it.each<[Parameters<typeof rewrite>[1], Parameters<typeof rewrite>[2], string]>([
    ['double-tilde', 'backward', '~P'],
    ['contrapositive', 'forward', '<P∧Q>'],
    ['contrapositive', 'backward', '<~P⊃Q>'],
    ['de-morgan', 'forward', '<~P∧Q>'],
    ['de-morgan', 'backward', '~<P∧Q>'],
    ['switcheroo', 'forward', '<P∧Q>'],
    ['switcheroo', 'backward', '<P⊃Q>'],
  ])('%s going %s does not apply to %s', (rule, direction, text) => {
    expect(rewrite(formula(text), rule, direction)).toBeNull()
  })
})

describe('the fantasy rule', () => {
  it('opens a fantasy with its premise as the first line', () => {
    const proof = derive(push('P'))
    expect(proof.lines[0]).toMatchObject({ text: 'P', scope: [0], justification: { kind: 'premise' } })
    expect(proof.scope).toEqual([0])
  })

  it('pops out with premise ⊃ last line', () => {
    const proof = derive(push('<P∧Q>'), { kind: 'separation', line: 0, side: 'right' }, pop)
    expect(proof.lines[2]).toMatchObject({
      text: '<<P∧Q>⊃Q>',
      scope: [],
      justification: { kind: 'fantasy', premise: 0, conclusion: 1 },
    })
  })

  it('makes a theorem out of a fantasy where nothing happens', () => {
    expect(texts(derive(push('P'), pop))).toEqual(['P', '<P⊃P>'])
  })

  it('uses the line a nested fantasy produced as the outer one ends', () => {
    const proof = derive(push('P'), push('Q'), pop, pop)
    expect(texts(proof)).toEqual(['P', 'Q', '<Q⊃Q>', '<P⊃<Q⊃Q>>'])
  })

  it('gives every fantasy its own number, even after one has closed', () => {
    const proof = derive(push('P'), pop, push('Q'))
    expect(proof.lines[2]?.scope).toEqual([1])
  })

  it('cannot pop when no fantasy is open', () => {
    expect(play(EMPTY_PROOF, pop)).toMatchObject({ ok: false, error: { kind: 'no-fantasy-open' } })
  })

  it('counts only lines outside every fantasy as theorems', () => {
    const proof = derive(push('P'), pop)
    expect(proof.lines.map(isTheorem)).toEqual([false, true])
  })
})

describe('what a fantasy keeps in and lets in', () => {
  it('will not use a line from a fantasy that has closed', () => {
    const proof = derive(push('P'), pop)
    const result = play(proof, { kind: 'joining', left: 0, right: 1 })
    expect(result).toMatchObject({ ok: false, error: { kind: 'fantasy-closed' } })
    if (!result.ok) expect(result.error.message).toContain('What happens in a fantasy stays there')
  })

  it('will not use an outside line directly from inside a fantasy', () => {
    const proof = derive(push('P'), pop, push('Q'))
    const result = play(proof, { kind: 'joining', left: 1, right: 2 })
    expect(result).toMatchObject({ ok: false, error: { kind: 'needs-carry-over' } })
  })

  it('carries a line in from one level up', () => {
    const proof = derive(push('P'), push('Q'), { kind: 'carry-over', line: 0 })
    expect(proof.lines[2]).toMatchObject({ text: 'P', scope: [0, 1] })
  })

  it('carries a line in from further out too', () => {
    const proof = derive(push('P'), pop, push('Q'), push('R'), { kind: 'carry-over', line: 1 })
    expect(proof.lines[4]).toMatchObject({ text: '<P⊃P>', scope: [1, 2] })
  })

  it('will not carry anything out of a fantasy', () => {
    const proof = derive(push('P'), pop, push('Q'))
    expect(play(proof, { kind: 'carry-over', line: 0 })).toMatchObject({
      ok: false,
      error: { kind: 'fantasy-closed' },
    })
  })

  it('has nothing to carry when there is no fantasy, or the line is already there', () => {
    expect(play(derive(push('P'), pop), { kind: 'carry-over', line: 1 })).toMatchObject({
      ok: false,
      error: { kind: 'nothing-to-carry' },
    })
    expect(play(derive(push('P')), { kind: 'carry-over', line: 0 })).toMatchObject({
      ok: false,
      error: { kind: 'nothing-to-carry' },
    })
  })

  it('reports which lines are in reach', () => {
    const proof = derive(push('P'), pop, push('Q'))
    expect([0, 1, 2].map((index) => isUsable(proof, index))).toEqual([false, false, true])
    expect([0, 1, 2].map((index) => canCarryOver(proof, index))).toEqual([false, true, false])
  })
})

describe('the other rules', () => {
  it('joins two lines in the order asked for', () => {
    const proof = derive(push('P'), push('Q'), { kind: 'carry-over', line: 0 }, { kind: 'joining', left: 2, right: 1 })
    expect(proof.lines[3]?.text).toBe('<P∧Q>')
  })

  it('separates either side of a ∧', () => {
    const proof = derive(
      push('<P∧~Q>'),
      { kind: 'separation', line: 0, side: 'left' },
      { kind: 'separation', line: 0, side: 'right' },
    )
    expect(texts(proof).slice(1)).toEqual(['P', '~Q'])
  })

  it('will not separate a line whose main connective is not ∧', () => {
    const result = play(derive(push('<P∨Q>')), { kind: 'separation', line: 0, side: 'left' })
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error.message).toBe(
        "The separation rule needs a line of the shape <x∧y>. Line 1 is <P∨Q>, and its main connective isn't ∧.",
      )
    }
  })

  it('detaches y from x and <x⊃y>', () => {
    const proof = derive(
      push('<P∧<P⊃Q>>'),
      { kind: 'separation', line: 0, side: 'left' },
      { kind: 'separation', line: 0, side: 'right' },
      { kind: 'detachment', premise: 1, implication: 2 },
    )
    expect(proof.lines[3]?.text).toBe('Q')
  })

  it('will not detach when the two x are not the same', () => {
    const proof = derive(
      push('<Q∧<P⊃Q>>'),
      { kind: 'separation', line: 0, side: 'left' },
      { kind: 'separation', line: 0, side: 'right' },
    )
    const result = play(proof, { kind: 'detachment', premise: 1, implication: 2 })
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error.message).toBe(
        'The rule of detachment needs x and <x⊃y>, with exactly the same x in both. Line 3 has P before its ⊃, and line 2 is Q.',
      )
    }
  })

  it('will not detach from something that is not an implication', () => {
    const proof = derive(push('P'))
    expect(play(proof, { kind: 'detachment', premise: 0, implication: 0 })).toMatchObject({
      ok: false,
      error: { kind: 'wrong-shape' },
    })
  })

  it('rewrites a formula buried inside a line', () => {
    const proof = derive(push('<P∧<Q∨R>>'), {
      kind: 'rewrite',
      rule: 'switcheroo',
      direction: 'forward',
      line: 0,
      path: ['right'],
    })
    expect(proof.lines[1]?.text).toBe('<P∧<~Q⊃R>>')
  })

  it('says what shape a rewrite was looking for', () => {
    const result = play(derive(push('<P∧Q>')), {
      kind: 'rewrite',
      rule: 'de-morgan',
      direction: 'forward',
      line: 0,
      path: [],
    })
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error.message).toBe(
        "Going this way, De Morgan's rule needs the shape <~x∧~y>. <P∧Q> doesn't have it.",
      )
    }
  })

  it('will not rewrite a part that is not there', () => {
    const result = play(derive(push('P')), {
      kind: 'rewrite',
      rule: 'double-tilde',
      direction: 'forward',
      line: 0,
      path: ['left'],
    })
    expect(result).toMatchObject({ ok: false, error: { kind: 'no-such-part' } })
  })

  it('will not point at a line that is not there', () => {
    expect(play(EMPTY_PROOF, { kind: 'separation', line: 3, side: 'left' })).toMatchObject({
      ok: false,
      error: { kind: 'no-such-line' },
    })
  })

  it('leaves the derivation it was given untouched', () => {
    const before = derive(push('P'))
    play(before, pop)
    expect(before.lines).toHaveLength(1)
    expect(before.scope).toEqual([0])
  })
})

describe('optionsFor', () => {
  it('lists what can be done with a line, once per distinct result', () => {
    const proof = derive(push('<~P∧~Q>'))
    expect(optionsFor(proof, 0).map((option) => `${option.move.kind === 'rewrite' ? option.move.rule : option.move.kind}: ${option.result}`)).toEqual([
      'separation: ~P',
      'separation: ~Q',
      'double-tilde: ~~<~P∧~Q>',
      'double-tilde: <~~~P∧~Q>',
      'double-tilde: <~P∧~~~Q>',
      'de-morgan: ~<P∨Q>',
    ])
  })

  it('offers detachment in whichever role the line can play', () => {
    const proof = derive(
      push('<P∧<P⊃Q>>'),
      { kind: 'separation', line: 0, side: 'left' },
      { kind: 'separation', line: 0, side: 'right' },
    )
    const detach = (index: number) =>
      optionsFor(proof, index).filter((option) => option.move.kind === 'detachment')
    expect(detach(1)).toEqual([{ move: { kind: 'detachment', premise: 1, implication: 2 }, result: 'Q' }])
    expect(detach(2)).toEqual([{ move: { kind: 'detachment', premise: 1, implication: 2 }, result: 'Q' }])
  })

  it('offers only carry-over for a line outside the current fantasy', () => {
    const proof = derive(push('P'), push('Q'))
    expect(optionsFor(proof, 0)).toEqual([{ move: { kind: 'carry-over', line: 0 }, result: 'P' }])
  })

  it('offers nothing for a line in a closed fantasy', () => {
    expect(optionsFor(derive(push('P'), pop), 0)).toEqual([])
  })

  it('only ever offers moves that can be played', () => {
    const proof = derive(...(EXAMPLES.at(-1)?.moves.slice(0, 6) ?? []))
    proof.lines.forEach((_, index) => {
      for (const option of optionsFor(proof, index)) {
        const next = play(proof, option.move)
        expect(next.ok).toBe(true)
        if (next.ok) expect(next.value.lines.at(-1)?.text).toBe(option.result)
      }
    })
  })
})

describe('the worked examples', () => {
  it.each(EXAMPLES.map((example) => [example.goal, example] as const))(
    'derives %s as a theorem',
    (goal, example) => {
      const proof = derive(...example.moves)
      const last = proof.lines.at(-1)
      expect(last?.text).toBe(goal)
      expect(last && isTheorem(last)).toBe(true)
      expect(proof.scope).toEqual([])
    },
  )
})

/**
 * The rules are supposed to be sound: whatever you derive inside a fantasy
 * really does follow from the premises of the fantasies you're in, and
 * whatever you derive outside every fantasy is a tautology. This plays a
 * lot of random legal moves and checks every line against a truth table.
 */
describe('soundness', () => {
  function random(seed: number) {
    let state = seed
    return (limit: number) => {
      state = (state * 1103515245 + 12345) % 2147483648
      return state % limit
    }
  }

  const PREMISES = [
    P,
    Q,
    not(P),
    and(P, Q),
    or(P, not(Q)),
    implies(P, Q),
    and(not(P), not(Q)),
    not(or(P, Q)),
    implies(not(Q), not(P)),
    and(P, implies(P, Q)),
  ]

  it('never derives a line that does not follow from the open premises', () => {
    for (let seed = 1; seed <= 60; seed += 1) {
      const pick = random(seed)
      let proof = EMPTY_PROOF

      for (let step = 0; step < 40; step += 1) {
        const moves: Move[] = []
        if (proof.scope.length < 3) {
          moves.push({ kind: 'push', premise: PREMISES[pick(PREMISES.length)] as Formula })
        }
        if (proof.scope.length > 0) moves.push(pop)

        proof.lines.forEach((line, index) => {
          if (line.text.length > 40) return
          for (const option of optionsFor(proof, index)) moves.push(option.move)
          if (isUsable(proof, index)) {
            moves.push({ kind: 'joining', left: index, right: pick(proof.lines.length) })
          }
        })

        const next = play(proof, moves[pick(moves.length)] as Move)
        if (next.ok) proof = next.value
      }

      proof.lines.forEach((line, index) => {
        const premises = line.scope.map((fantasy) => {
          const premise = proof.lines.find(
            (candidate) => candidate.justification.kind === 'premise' && candidate.scope.at(-1) === fantasy,
          )
          return premise?.formula as Formula
        })
        const claim = premises.reduceRight((rest, premise) => implies(premise, rest), line.formula)
        expect(decide(claim).kind, `seed ${seed}, line ${index + 1}: ${format(claim)}`).toBe('theorem')
      })
    }
  })
})

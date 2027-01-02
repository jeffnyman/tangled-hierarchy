import { and, atom, not, type Formula } from './formula'
import type { Move } from './proof'

const P = atom('P')
const Q = atom('Q')

export interface Example {
  readonly id: string
  /** What the derivation ends with, written out. */
  readonly goal: string
  /** One line on what the derivation is there to show. */
  readonly point: string
  readonly moves: readonly Move[]
}

const push = (premise: Formula): Move => ({ kind: 'push', premise })
const pop: Move = { kind: 'pop' }

/**
 * A handful of complete derivations, stored as the moves that build them
 * rather than as finished text. Playing the moves is what checks them.
 */
export const EXAMPLES: readonly Example[] = [
  {
    id: 'double-negation',
    goal: '<P⊃~~P>',
    point: 'The shortest useful fantasy: assume something, do one thing to it, and pop.',
    moves: [
      push(P),
      { kind: 'rewrite', rule: 'double-tilde', direction: 'forward', line: 0, path: [] },
      pop,
    ],
  },
  {
    id: 'swap-a-conjunction',
    goal: '<<P∧Q>⊃<Q∧P>>',
    point: 'Take a ∧ apart and put it back together the other way around.',
    moves: [
      push(and(P, Q)),
      { kind: 'separation', line: 0, side: 'left' },
      { kind: 'separation', line: 0, side: 'right' },
      { kind: 'joining', left: 2, right: 1 },
      pop,
    ],
  },
  {
    id: 'excluded-middle',
    goal: '<P∨~P>',
    point: 'A fantasy that does nothing at all still produces a theorem, and the switcheroo rule reshapes it.',
    moves: [
      push(not(P)),
      pop,
      { kind: 'rewrite', rule: 'switcheroo', direction: 'backward', line: 1, path: [] },
    ],
  },
  {
    id: 'nested-fantasy',
    goal: '<P⊃<Q⊃<P∧Q>>>',
    point: 'A fantasy inside a fantasy, with the carry-over rule bringing a line in from one level up.',
    moves: [
      push(P),
      push(Q),
      { kind: 'carry-over', line: 0 },
      { kind: 'joining', left: 2, right: 1 },
      pop,
      pop,
    ],
  },
  {
    id: 'anything-from-a-contradiction',
    goal: '<<P∧~P>⊃Q>',
    point: 'Assume a contradiction, and any formula at all follows from it.',
    moves: [
      push(and(P, not(P))),
      { kind: 'separation', line: 0, side: 'left' },
      { kind: 'separation', line: 0, side: 'right' },
      push(not(Q)),
      { kind: 'carry-over', line: 1 },
      { kind: 'rewrite', rule: 'double-tilde', direction: 'forward', line: 4, path: [] },
      pop,
      { kind: 'rewrite', rule: 'contrapositive', direction: 'backward', line: 6, path: [] },
      { kind: 'detachment', premise: 2, implication: 7 },
      pop,
    ],
  },
]

export function exampleById(id: string): Example | undefined {
  return EXAMPLES.find((example) => example.id === id)
}

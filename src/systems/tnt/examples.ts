import { numeral, ZERO, variable, type Formula, type Term } from './formula'
import { parseFormula } from './parser'
import type { Move } from './proof'

export interface Example {
  readonly id: string
  /** What the derivation ends with, written out. */
  readonly goal: string
  /** What the last line says, read as a statement about numbers. */
  readonly meaning: string
  /** One line on what the derivation is there to show. */
  readonly point: string
  readonly moves: readonly Move[]
}

function formula(text: string): Formula {
  const parsed = parseFormula(text)
  if (!parsed.ok) throw new Error(`${text}: ${parsed.error.message}`)
  return parsed.value
}

const push = (premise: string): Move => ({ kind: 'push', premise: formula(premise) })
const pop: Move = { kind: 'pop' }
const specify = (line: number, term: Term): Move => ({ kind: 'specification', line, term })

const ONE = numeral(1)
const b = variable('b')

/** The seven lines that get from the axioms to (S0+S0)=SS0. */
const ONE_PLUS_ONE: readonly Move[] = [
  { kind: 'axiom', axiom: 3 },
  specify(0, ONE),
  specify(1, ZERO),
  { kind: 'axiom', axiom: 2 },
  specify(3, ONE),
  { kind: 'add-s', line: 4 },
  { kind: 'transitivity', first: 2, second: 5 },
]

/**
 * Complete derivations, stored as the moves that build them rather than as
 * finished text. Playing the moves is what checks them.
 *
 * The first and third follow derivations worked in the book. The others
 * were put together for this lab.
 */
export const EXAMPLES: readonly Example[] = [
  {
    id: 'one-plus-one',
    goal: '(S0+S0)=SS0',
    meaning: '1 plus 1 equals 2',
    point: 'Seven lines to add one and one. Specification does most of the work, and it takes two axioms.',
    moves: ONE_PLUS_ONE,
  },
  {
    id: 'no-predecessor-of-zero',
    goal: '~∃a:Sa=0',
    meaning: 'there is no number whose successor is 0',
    point: 'The rule of interchange turning "for every a, not" into "there is no a."',
    moves: [
      { kind: 'axiom', axiom: 1 },
      { kind: 'rewrite', rule: 'interchange', direction: 'forward', line: 0, path: [] },
    ],
  },
  {
    id: 'zero-plus',
    goal: '∀b:(0+b)=b',
    meaning: 'for every b, 0 plus b equals b',
    point: 'The rule of induction. A fantasy shows that each case leads to the next, one specification gives the first case, and the rule does the rest.',
    moves: [
      { kind: 'axiom', axiom: 3 },
      specify(0, ZERO),
      specify(1, b),
      push('(0+b)=b'),
      { kind: 'add-s', line: 3 },
      { kind: 'carry-over', line: 2 },
      { kind: 'transitivity', first: 5, second: 4 },
      pop,
      { kind: 'generalization', line: 7, variable: 'b' },
      { kind: 'axiom', axiom: 2 },
      specify(9, ZERO),
      { kind: 'induction', step: 8, base: 10 },
    ],
  },
  {
    id: 'something-doubles-to-two',
    goal: '∃b:(b+b)=SS0',
    meaning: 'there is a number that, added to itself, gives 2',
    point: 'The rule of existence, replacing two of the three appearances of S0 and leaving the third alone.',
    moves: [...ONE_PLUS_ONE, { kind: 'existence', line: 6, occurrences: [1, 3], variable: 'b' }],
  },
  {
    id: 'one-is-not-zero',
    goal: '~S0=0',
    meaning: '1 does not equal 0',
    point: 'The shortest derivation there is: one axiom and one specification.',
    moves: [{ kind: 'axiom', axiom: 1 }, specify(0, ZERO)],
  },
]

export function exampleById(id: string): Example | undefined {
  return EXAMPLES.find((example) => example.id === id)
}

/** Strings to try reading, with what they say. Some are true, one is false, and one isn't well-formed. */
export const SAMPLE_STRINGS: readonly { readonly text: string; readonly note: string }[] = [
  { text: '(SS0·SS0)=SSSS0', note: 'A true equation between numerals.' },
  { text: '~∃a:(a·a)=SS0', note: '2 is not a square. True, and closed.' },
  { text: '∃b:(b+b)=a', note: 'Open: a is free. It says "a is even" without saying which a.' },
  { text: '∀a:∃b:b=Sa', note: 'Every number has a successor.' },
  { text: 'S0=0', note: 'Perfectly well-formed, and false. Well-formed only means it says something.' },
  { text: '∀a:a=b∧b=a', note: 'The ∧ needs angle brackets around it and the two formulas it joins.' },
]

/** A move the checker refuses, and the derivation it's refused in. */
export interface Trap {
  readonly id: string
  /** What's being tried, in a few words. */
  readonly attempt: string
  readonly moves: readonly Move[]
  readonly move: Move
}

/**
 * The three places where TNT's rules have fine print about variables. Each
 * is a move that looks reasonable and would let something false through.
 */
export const TRAPS: readonly Trap[] = [
  {
    id: 'capture',
    attempt: 'Specification, putting b in for a',
    moves: [push('∀a:∃b:b=Sa')],
    move: specify(0, b),
  },
  {
    id: 'generalize-in-fantasy',
    attempt: 'Generalization on a',
    moves: [push('a=0')],
    move: { kind: 'generalization', line: 0, variable: 'a' },
  },
  {
    id: 'existence-under-a-quantifier',
    attempt: 'Existence, replacing the last a with b',
    moves: [{ kind: 'axiom', axiom: 2 }],
    move: { kind: 'existence', line: 0, occurrences: [3], variable: 'b' },
  },
]

export function trapById(id: string): Trap | undefined {
  return TRAPS.find((trap) => trap.id === id)
}

import { analyze, formString, tokenize, type PqForm, type PqString, type Token } from './strings'

export type InterpretationId = 'addition' | 'subtraction' | 'nonsense'

/**
 * A way of reading the symbols as if they stood for something.
 *
 * The system doesn't come with one of these. An interpretation is something a
 * person brings to it, and the system has no say in whether it's a good one.
 */
export interface Interpretation {
  readonly id: InterpretationId
  readonly name: string
  /** What p is read as. */
  readonly p: string
  /** What q is read as. */
  readonly q: string
  /** What a run of hyphens is read as. */
  readonly hyphens: (count: number) => string
  /** A short label for a run of hyphens, for annotating a string in place. */
  readonly hyphensLabel: (count: number) => string
  /**
   * Whether the sentence a well-formed string turns into is true. Null when
   * the interpretation doesn't produce sentences that can be true or false.
   */
  readonly isTrue: (form: PqForm) => boolean | null
}

export const INTERPRETATIONS: readonly Interpretation[] = [
  {
    id: 'addition',
    name: 'Addition',
    p: 'plus',
    q: 'equals',
    hyphens: (count) => String(count),
    hyphensLabel: (count) => String(count),
    isTrue: ({ x, y, z }) => x + y === z,
  },
  {
    id: 'subtraction',
    name: 'Subtraction',
    p: 'equals',
    q: 'taken from',
    hyphens: (count) => String(count),
    hyphensLabel: (count) => String(count),
    isTrue: ({ x, y, z }) => x === z - y,
  },
  {
    id: 'nonsense',
    name: 'Horses and apples',
    p: 'horse',
    q: 'happy',
    hyphens: (count) => Array.from({ length: count }, () => 'apple').join(' '),
    hyphensLabel: (count) => (count === 1 ? 'apple' : `apple ×${count}`),
    isTrue: () => null,
  },
]

export function interpretationById(id: InterpretationId): Interpretation {
  const found = INTERPRETATIONS.find((interpretation) => interpretation.id === id)
  if (!found) throw new Error(`There is no interpretation called "${id}".`)
  return found
}

/** What one chunk of a string is read as. */
export function readToken(token: Token, interpretation: Interpretation): string {
  switch (token.kind) {
    case 'p':
      return interpretation.p
    case 'q':
      return interpretation.q
    case 'hyphens':
      return interpretation.hyphens(token.count)
  }
}

/**
 * Reads a string symbol by symbol, whether or not it's well-formed.
 *
 * That's deliberate. A string like --p--p--q------ reads as a perfectly true
 * sentence about addition, and it still isn't a theorem. The reading can run
 * ahead of the system. The system doesn't follow.
 */
export function read(string: PqString, interpretation: Interpretation): string {
  return tokenize(string)
    .map((token) => readToken(token, interpretation))
    .join(' ')
}

/**
 * Whether a string's reading is true. Null if the string isn't well-formed
 * or the interpretation doesn't deal in true and false.
 */
export function readingIsTrue(string: PqString, interpretation: Interpretation): boolean | null {
  const form = analyze(string)
  return form.ok ? interpretation.isTrue(form.value) : null
}

/**
 * Going the other way: the string that says "a plus b equals c" under the
 * addition interpretation. The claim doesn't have to be true.
 */
export function stringForClaim(a: number, b: number, c: number): PqString {
  return formString({ x: a, y: b, z: c })
}

/** The theorem that says "a plus b equals" whatever a plus b actually is. */
export function stringForSum(a: number, b: number): PqString {
  return stringForClaim(a, b, a + b)
}

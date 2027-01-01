import type { HyphenForm, Token } from './system'

/**
 * A way of reading the symbols as if they stood for something.
 *
 * A system doesn't come with one of these. An interpretation is something a
 * person brings to it, and the system has no say in whether it's a good one.
 */
export interface Interpretation<Id extends string = string> {
  readonly id: Id
  readonly name: string
  /** What the operator (p or t) is read as. */
  readonly operator: string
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
  readonly isTrue: (form: HyphenForm) => boolean | null
}

/** What one chunk of a string is read as. */
export function readToken(token: Token, interpretation: Interpretation): string {
  switch (token.kind) {
    case 'hyphens':
      return interpretation.hyphens(token.count)
    case 'q':
      return interpretation.q
    default:
      return interpretation.operator
  }
}

/**
 * Reads a string chunk by chunk, whether or not it's well-formed.
 *
 * That's deliberate. A string can read as a perfectly true sentence and still
 * not be a theorem. The reading can run ahead of the system. The system
 * doesn't follow.
 */
export function readTokens(tokens: readonly Token[], interpretation: Interpretation): string {
  return tokens.map((token) => readToken(token, interpretation)).join(' ')
}

/** The reading every system can have and none can use: words that connect to nothing. */
export function nonsenseReading<Id extends string>(id: Id): Interpretation<Id> {
  return {
    id,
    name: 'Horses and apples',
    operator: 'horse',
    q: 'happy',
    hyphens: (count) => Array.from({ length: count }, () => 'apple').join(' '),
    hyphensLabel: (count) => (count === 1 ? 'apple' : `apple ×${count}`),
    isTrue: () => null,
  }
}

import {
  nonsenseReading,
  readTokens,
  type Interpretation as HyphenInterpretation,
} from '../core/interpretation'
import { analyze, formString, tokenize, type PqString } from './system'

export type InterpretationId = 'addition' | 'subtraction' | 'nonsense'

export type Interpretation = HyphenInterpretation<InterpretationId>

export const INTERPRETATIONS: readonly Interpretation[] = [
  {
    id: 'addition',
    name: 'Addition',
    operator: 'plus',
    q: 'equals',
    hyphens: (count) => String(count),
    hyphensLabel: (count) => String(count),
    isTrue: ({ x, y, z }) => x + y === z,
  },
  {
    id: 'subtraction',
    name: 'Subtraction',
    operator: 'equals',
    q: 'taken from',
    hyphens: (count) => String(count),
    hyphensLabel: (count) => String(count),
    isTrue: ({ x, y, z }) => x === z - y,
  },
  nonsenseReading('nonsense'),
]

export function interpretationById(id: InterpretationId): Interpretation {
  const found = INTERPRETATIONS.find((interpretation) => interpretation.id === id)
  if (!found) throw new Error(`There is no interpretation called "${id}".`)
  return found
}

/**
 * Reads a string symbol by symbol, whether or not it's well-formed.
 *
 * A string like --p--p--q------ reads as a perfectly true sentence about
 * addition, and it still isn't a theorem.
 */
export function read(string: PqString, interpretation: Interpretation): string {
  return readTokens(tokenize(string), interpretation)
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

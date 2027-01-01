import {
  nonsenseReading,
  readTokens,
  type Interpretation as HyphenInterpretation,
} from '../core/interpretation'
import { analyze, formString, tokenize, type TqString } from './system'

export type InterpretationId = 'multiplication' | 'division' | 'nonsense'

export type Interpretation = HyphenInterpretation<InterpretationId>

export const INTERPRETATIONS: readonly Interpretation[] = [
  {
    id: 'multiplication',
    name: 'Multiplication',
    operator: 'times',
    q: 'equals',
    hyphens: (count) => String(count),
    hyphensLabel: (count) => String(count),
    isTrue: ({ x, y, z }) => x * y === z,
  },
  {
    id: 'division',
    name: 'Division',
    operator: 'equals',
    q: 'divided into',
    hyphens: (count) => String(count),
    hyphensLabel: (count) => String(count),
    isTrue: ({ x, y, z }) => x * y === z,
  },
  nonsenseReading('nonsense'),
]

export function interpretationById(id: InterpretationId): Interpretation {
  const found = INTERPRETATIONS.find((interpretation) => interpretation.id === id)
  if (!found) throw new Error(`There is no interpretation called "${id}".`)
  return found
}

/** Reads a string symbol by symbol, whether or not it's well-formed. */
export function read(string: TqString, interpretation: Interpretation): string {
  return readTokens(tokenize(string), interpretation)
}

/**
 * Whether a string's reading is true. Null if the string isn't well-formed
 * or the interpretation doesn't deal in true and false.
 */
export function readingIsTrue(string: TqString, interpretation: Interpretation): boolean | null {
  const form = analyze(string)
  return form.ok ? interpretation.isTrue(form.value) : null
}

/**
 * Going the other way: the string that says "a times b equals c" under the
 * multiplication interpretation. The claim doesn't have to be true.
 */
export function stringForClaim(a: number, b: number, c: number): TqString {
  return formString({ x: a, y: b, z: c })
}

/** The theorem that says "a times b equals" whatever a times b actually is. */
export function stringForProduct(a: number, b: number): TqString {
  return stringForClaim(a, b, a * b)
}

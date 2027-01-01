import { err, ok, type Result } from '../../shared/result'

export const SYMBOLS = ['p', 'q', '-'] as const

export type PqSymbol = (typeof SYMBOLS)[number]

declare const pqBrand: unique symbol

/**
 * A string made of nothing but p, q, and hyphens.
 *
 * That's all this type promises. Whether the string is well-formed, let alone
 * a theorem, is a separate question.
 */
export type PqString = string & { readonly [pqBrand]: true }

export type ParseError =
  | { readonly kind: 'empty'; readonly message: string }
  | {
      readonly kind: 'illegal-symbol'
      readonly symbol: string
      /** Zero-based index of the offending symbol, after whitespace is removed. */
      readonly position: number
      readonly message: string
    }

/**
 * Turns whatever someone typed into a pq string, if it is one.
 *
 * Whitespace, capital letters, and the various dashes that phones and word
 * processors like to substitute for a hyphen are all forgiven.
 */
export function parsePqString(input: string): Result<PqString, ParseError> {
  const cleaned = input
    .replace(/\s+/g, '')
    .replace(/[\u2010-\u2015\u2212]/g, '-')
    .replace(/[PQ]/g, (letter) => letter.toLowerCase())

  if (cleaned.length === 0) {
    return err({
      kind: 'empty',
      message: 'There is nothing here yet. A pq string needs at least one symbol.',
    })
  }

  const symbols = [...cleaned]
  const position = symbols.findIndex((symbol) => !(SYMBOLS as readonly string[]).includes(symbol))

  if (position !== -1) {
    const symbol = symbols[position] ?? ''
    return err({
      kind: 'illegal-symbol',
      symbol,
      position,
      message: `The pq-system only has three symbols: p, q, and the hyphen. "${symbol}" (symbol ${position + 1}) isn't one of them.`,
    })
  }

  return ok(cleaned as PqString)
}

/** A string seen as chunks: each run of hyphens is one chunk, and so is each p or q. */
export type Token =
  | { readonly kind: 'hyphens'; readonly count: number }
  | { readonly kind: 'p' }
  | { readonly kind: 'q' }

export function tokenize(string: PqString): Token[] {
  const tokens: Token[] = []

  for (const run of string.match(/-+|p|q/g) ?? []) {
    if (run === 'p') tokens.push({ kind: 'p' })
    else if (run === 'q') tokens.push({ kind: 'q' })
    else tokens.push({ kind: 'hyphens', count: run.length })
  }

  return tokens
}

/**
 * The shape of a well-formed string: x hyphens, then p, then y hyphens, then
 * q, then z hyphens. All three counts are at least one.
 */
export interface PqForm {
  readonly x: number
  readonly y: number
  readonly z: number
}

export type FormErrorKind = 'no-p' | 'extra-p' | 'no-q' | 'extra-q' | 'q-before-p' | 'empty-group'

export interface FormError {
  readonly kind: FormErrorKind
  readonly message: string
}

/**
 * Checks whether a string is well-formed and, if so, reports its shape.
 *
 * Well-formed is a much weaker thing than being a theorem. It only means the
 * string has the right outline to be worth asking about.
 */
export function analyze(string: PqString): Result<PqForm, FormError> {
  const pCount = countOf(string, 'p')
  const qCount = countOf(string, 'q')

  if (pCount === 0) {
    return err({ kind: 'no-p', message: 'A well-formed string has exactly one p. This one has none.' })
  }
  if (pCount > 1) {
    return err({
      kind: 'extra-p',
      message: `A well-formed string has exactly one p. This one has ${pCount}.`,
    })
  }
  if (qCount === 0) {
    return err({ kind: 'no-q', message: 'A well-formed string has exactly one q. This one has none.' })
  }
  if (qCount > 1) {
    return err({
      kind: 'extra-q',
      message: `A well-formed string has exactly one q. This one has ${qCount}.`,
    })
  }

  const pAt = string.indexOf('p')
  const qAt = string.indexOf('q')

  if (qAt < pAt) {
    return err({
      kind: 'q-before-p',
      message: 'In a well-formed string the p comes first and the q comes after it. Here the q is ahead of the p.',
    })
  }

  const form: PqForm = { x: pAt, y: qAt - pAt - 1, z: string.length - qAt - 1 }

  const missing =
    form.x === 0 ? 'before the p' : form.y === 0 ? 'between the p and the q' : form.z === 0 ? 'after the q' : null

  if (missing) {
    return err({
      kind: 'empty-group',
      message: `A well-formed string has at least one hyphen in each of three places: before the p, between the p and the q, and after the q. There's nothing ${missing}.`,
    })
  }

  return ok(form)
}

/** Builds the string with a given shape. The counts must be whole numbers of at least one. */
export function formString(form: PqForm): PqString {
  for (const count of [form.x, form.y, form.z]) {
    if (!Number.isInteger(count) || count < 1) {
      throw new RangeError('Every hyphen group in a well-formed string has at least one hyphen.')
    }
  }
  return `${'-'.repeat(form.x)}p${'-'.repeat(form.y)}q${'-'.repeat(form.z)}` as PqString
}

function countOf(string: PqString, symbol: PqSymbol): number {
  return string.split(symbol).length - 1
}

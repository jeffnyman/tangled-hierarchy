import { err, ok, type Result } from '../shared/result'

export const SYMBOLS = ['M', 'I', 'U'] as const

export type MiuSymbol = (typeof SYMBOLS)[number]

declare const miuBrand: unique symbol

/**
 * A string made of nothing but M, I, and U.
 *
 * That's all this type promises. It says nothing about whether the string is
 * a theorem. Plenty of MIU strings aren't.
 */
export type MiuString = string & { readonly [miuBrand]: true }

/** The one string the system hands you for free. */
export const AXIOM = 'MI' as MiuString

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
 * Turns whatever someone typed into an MIU string, if it is one.
 *
 * Lowercase letters and stray whitespace are forgiven. Anything else that
 * isn't M, I, or U is not.
 */
export function parseMiuString(input: string): Result<MiuString, ParseError> {
  const cleaned = input.replace(/\s+/g, '').toUpperCase()

  if (cleaned.length === 0) {
    return err({
      kind: 'empty',
      message: 'There is nothing here yet. An MIU string needs at least one symbol.',
    })
  }

  const symbols = [...cleaned]
  const position = symbols.findIndex((symbol) => !isMiuSymbol(symbol))

  if (position !== -1) {
    const symbol = symbols[position] ?? ''
    return err({
      kind: 'illegal-symbol',
      symbol,
      position,
      message: `The MIU-system only has three symbols: M, I, and U. "${symbol}" (symbol ${position + 1}) isn't one of them.`,
    })
  }

  return ok(cleaned as MiuString)
}

export function isMiuSymbol(symbol: string): symbol is MiuSymbol {
  return (SYMBOLS as readonly string[]).includes(symbol)
}

/** How many I's a string contains. This number turns out to matter a lot. */
export function iCount(string: MiuString): number {
  let count = 0
  for (const symbol of string) {
    if (symbol === 'I') count += 1
  }
  return count
}

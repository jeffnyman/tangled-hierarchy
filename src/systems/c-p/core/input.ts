import { err, ok, type Result } from '../../shared/result'
import type { ParseError } from '../../pq-tq/core/system'

export type { ParseError }

/**
 * Tidies up whatever someone typed, and checks it against a system's symbols.
 *
 * Whitespace is dropped, the various dashes that phones and word processors
 * like to substitute for a hyphen become hyphens, and letters become
 * capitals, since every letter in the C-system and P-system is one.
 *
 * `describe` turns the first symbol that doesn't belong into a sentence.
 */
export function parseSymbols<S extends string>(
  input: string,
  symbols: readonly string[],
  nothingThere: string,
  describe: (symbol: string, position: number) => string,
): Result<S, ParseError> {
  const cleaned = input
    .replace(/\s+/g, '')
    .replace(/[\u2010-\u2015\u2212]/g, '-')
    .toUpperCase()

  if (cleaned.length === 0) {
    return err({ kind: 'empty', message: nothingThere })
  }

  const typed = [...cleaned]
  const position = typed.findIndex((symbol) => !symbols.includes(symbol))

  if (position !== -1) {
    const symbol = typed[position] ?? ''
    return err({ kind: 'illegal-symbol', symbol, position, message: describe(symbol, position) })
  }

  return ok(cleaned as S)
}

/** "one hyphen", "two hyphens", "7 hyphens". */
export function hyphenCount(count: number): string {
  const words = ['no', 'one', 'two', 'three', 'four', 'five', 'six']
  return `${words[count] ?? count} ${count === 1 ? 'hyphen' : 'hyphens'}`
}

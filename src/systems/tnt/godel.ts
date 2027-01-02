import { err, ok, type Result } from '../shared/result'
import { allVariables, format, freeVariables, renameVariables, substitute, variable, type Formula } from './formula'
import { normalizeInput } from './parser'
import type { Proof } from './proof'

/**
 * Gödel numbering for TNT: every symbol gets a three-digit number, a
 * codon, and a string becomes the number you get by writing its codons
 * one after another.
 *
 * The table is the book's. Note what isn't in it: b, c, d, and e. The
 * numbering is for the austere version of TNT, which makes do with a and
 * as many primes as it needs.
 */
export const CODONS: readonly { readonly symbol: string; readonly codon: string; readonly name: string }[] = [
  { symbol: '0', codon: '666', name: 'zero' },
  { symbol: 'S', codon: '123', name: 'successor' },
  { symbol: '=', codon: '111', name: 'equals' },
  { symbol: '+', codon: '112', name: 'plus' },
  { symbol: '·', codon: '236', name: 'times' },
  { symbol: '(', codon: '362', name: 'opening parenthesis' },
  { symbol: ')', codon: '323', name: 'closing parenthesis' },
  { symbol: '<', codon: '212', name: 'opening angle bracket' },
  { symbol: '>', codon: '213', name: 'closing angle bracket' },
  { symbol: '[', codon: '312', name: 'push into a fantasy' },
  { symbol: ']', codon: '313', name: 'pop out of a fantasy' },
  { symbol: 'a', codon: '262', name: 'the variable' },
  { symbol: '′', codon: '163', name: 'prime' },
  { symbol: '∧', codon: '161', name: 'and' },
  { symbol: '∨', codon: '616', name: 'or' },
  { symbol: '⊃', codon: '633', name: 'implies' },
  { symbol: '~', codon: '223', name: 'not' },
  { symbol: '∃', codon: '333', name: 'there exists' },
  { symbol: '∀', codon: '626', name: 'for all' },
  { symbol: ':', codon: '636', name: 'colon' },
]

/** The codon that goes between one line of a derivation and the next. It stands for no symbol. */
export const PUNCTUATION = '611'

const CODON_OF = new Map(CODONS.map(({ symbol, codon }) => [symbol, codon]))
const SYMBOL_OF = new Map(CODONS.map(({ symbol, codon }) => [codon, symbol]))

export interface Codon {
  /** The symbol the codon stands for, or null for the punctuation between lines. */
  readonly symbol: string | null
  readonly codon: string
}

export interface Encoding {
  readonly codons: readonly Codon[]
  /** The Gödel number written out, three digits per symbol. */
  readonly digits: string
  readonly number: bigint
}

export interface GodelError {
  /** Where the trouble is: which symbol when encoding, which codon when decoding. Counted from zero. */
  readonly position: number
  readonly message: string
}

function assemble(codons: readonly Codon[]): Encoding {
  const digits = codons.map(({ codon }) => codon).join('')
  return { codons, digits, number: BigInt(digits) }
}

/**
 * The Gödel number of a string of TNT symbols. The string doesn't have to
 * be well-formed. Any string of symbols has a number, which is the whole
 * idea: the numbering doesn't know or care what the symbols are for.
 */
export function encode(text: string): Result<Encoding, GodelError> {
  const symbols = [...normalizeInput(text)]

  if (symbols.length === 0) {
    return err({ position: 0, message: 'There is nothing here to number yet.' })
  }

  const codons: Codon[] = []

  for (const [position, symbol] of symbols.entries()) {
    const codon = CODON_OF.get(symbol)

    if (codon === undefined) {
      return err({
        position,
        message: /^[b-e]$/.test(symbol)
          ? `There's no codon for ${symbol}. The numbering is for austere TNT, where the only variable letter is a, and further variables are a′, a′′, and so on. The string has to be rewritten that way first.`
          : `"${symbol}" (symbol ${position + 1}) isn't a symbol of TNT, so it has no codon.`,
      })
    }
    codons.push({ symbol, codon })
  }

  return ok(assemble(codons))
}

/** The Gödel number of a whole derivation: its lines in order, with the punctuation codon between them. */
export function encodeLines(lines: readonly string[]): Result<Encoding, GodelError & { readonly line: number }> {
  const codons: Codon[] = []

  for (const [index, line] of lines.entries()) {
    const encoded = encode(line)
    if (!encoded.ok) return err({ ...encoded.error, line: index })

    if (index > 0) codons.push({ symbol: null, codon: PUNCTUATION })
    codons.push(...encoded.value.codons)
  }

  if (codons.length === 0) return err({ position: 0, line: 0, message: 'There is nothing here to number yet.' })
  return ok(assemble(codons))
}

export interface Decoding {
  readonly codons: readonly Codon[]
  /** The strings the number spells: one, or several if there's punctuation in it. */
  readonly lines: readonly string[]
}

/**
 * Reads a number back as the string of symbols it's the Gödel number of,
 * or explains why it isn't the Gödel number of anything. Most numbers
 * aren't.
 */
export function decode(input: string | bigint): Result<Decoding, GodelError> {
  const digits = typeof input === 'bigint' ? input.toString() : input.replace(/[\s,_]/g, '')

  if (digits.length === 0) return err({ position: 0, message: 'There is no number here yet.' })

  if (!/^\d+$/.test(digits)) {
    return err({ position: 0, message: 'A Gödel number is a whole number, so it can only have digits in it.' })
  }

  if (digits.length % 3 !== 0) {
    return err({
      position: Math.floor(digits.length / 3),
      message: `This number has ${digits.length} ${digits.length === 1 ? 'digit' : 'digits'}. Every symbol is three digits, so a Gödel number always has a multiple of three.`,
    })
  }

  const codons: Codon[] = []

  for (let position = 0; position * 3 < digits.length; position += 1) {
    const codon = digits.slice(position * 3, position * 3 + 3)
    const symbol = codon === PUNCTUATION ? null : SYMBOL_OF.get(codon)

    if (symbol === undefined) {
      return err({
        position,
        message: `The ${ordinal(position + 1)} group of three digits is ${codon}, and no symbol has that codon. So this isn't the Gödel number of any string.`,
      })
    }
    codons.push({ symbol, codon })
  }

  const lines = codons
    .map(({ symbol }) => symbol ?? '\n')
    .join('')
    .split('\n')

  return ok({ codons, lines })
}

function ordinal(value: number): string {
  const tens = value % 100
  if (tens >= 11 && tens <= 13) return `${value}th`
  return `${value}${['th', 'st', 'nd', 'rd'][value % 10] ?? 'th'}`
}

/**
 * New names for a set of variables, using only a and primes. Variables
 * that are already an a keep their names. Each of the others gets the a
 * with the fewest primes that nothing else is using.
 */
export function austereNames(names: readonly string[]): Map<string, string> {
  const renamed = new Map<string, string>()
  const taken = new Set(names.filter((name) => name.startsWith('a')))
  let primes = 0

  for (const name of names) {
    if (name.startsWith('a')) {
      renamed.set(name, name)
      continue
    }
    if (renamed.has(name)) continue

    while (taken.has(`a${'′'.repeat(primes)}`)) primes += 1
    const fresh = `a${'′'.repeat(primes)}`
    taken.add(fresh)
    renamed.set(name, fresh)
  }

  return renamed
}

/** A formula rewritten in austere TNT, with a and primes for every variable. */
export function toAustere(formula: Formula): Formula {
  return renameVariables(formula, austereNames(allVariables(formula)))
}

/**
 * A derivation written out as the strings that get numbered: each line,
 * and a [ or a ] by itself wherever a fantasy is pushed into or popped out
 * of. Variables are renamed the same way throughout, so that b on one line
 * and b on another are still the same variable afterward.
 */
export function derivationStrings(proof: Proof): string[] {
  const names = austereNames([...new Set(proof.lines.flatMap((line) => allVariables(line.formula)))])
  const strings: string[] = []

  for (const line of proof.lines) {
    if (line.justification.kind === 'premise') strings.push('[')
    if (line.justification.kind === 'fantasy') strings.push(']')
    strings.push(format(renameVariables(line.formula, names)))
  }

  for (let open = proof.scope.length; open > 0; open -= 1) strings.push(']')
  return strings
}

/** Stands in for a numeral far too long to write out. */
export const NUMERAL_PLACEHOLDER = '▢'

export interface Arithmoquine {
  /** The Gödel number of the formula that was started with. */
  readonly number: bigint
  /** The new formula, with a placeholder wherever the numeral for that number goes. */
  readonly template: string
  /** How many places the numeral goes in. */
  readonly places: number
  /** How many symbols long the new formula is. */
  readonly length: bigint
}

/**
 * Arithmoquining: take a formula with a free in it, work out the formula's
 * own Gödel number, and put the numeral for that number in for a.
 *
 * The numeral has as many S's as the Gödel number is large, so the result
 * can be described but not written down.
 */
export function arithmoquine(formula: Formula): Result<Arithmoquine, string> {
  const encoded = encode(format(formula))
  if (!encoded.ok) return err(encoded.error.message)

  if (!freeVariables(formula).includes('a')) {
    return err(
      `Arithmoquining puts a number in for the free variable a, and a isn't free in ${format(formula)}.`,
    )
  }

  const template = format(substitute(formula, 'a', variable(NUMERAL_PLACEHOLDER)))
  const places = [...template].filter((symbol) => symbol === NUMERAL_PLACEHOLDER).length
  const others = BigInt([...template].length - places)

  return ok({
    number: encoded.value.number,
    template,
    places,
    length: others + BigInt(places) * (encoded.value.number + 1n),
  })
}

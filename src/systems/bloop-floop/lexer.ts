import { err, ok, type Result } from '../shared/result'

/** Where something is in the program text. Both count from one. */
export interface Position {
  readonly line: number
  readonly column: number
}

export interface SyntaxProblem {
  readonly position: Position
  readonly message: string
}

export const KEYWORDS = [
  'DEFINE',
  'PROCEDURE',
  'BLOCK',
  'BEGIN',
  'END',
  'CELL',
  'OUTPUT',
  'LOOP',
  'MU-LOOP',
  'AT',
  'MOST',
  'TIMES',
  'IF',
  'THEN',
  'QUIT',
  'ABORT',
  'YES',
  'NO',
  'AND',
  'OR',
  'NOT',
] as const

export type Keyword = (typeof KEYWORDS)[number]

export const PUNCTUATION = ['<=', '[', ']', '(', ')', '{', '}', ',', ';', ':', '.', '+', '×', '=', '<', '>'] as const

export type Punctuation = (typeof PUNCTUATION)[number]

export type Token =
  | { readonly kind: 'keyword'; readonly word: Keyword; readonly position: Position }
  /** A parameter or a procedure being called. Always uppercase. */
  | { readonly kind: 'name'; readonly name: string; readonly position: Position }
  /** A procedure's name in quotation marks, as it appears where the procedure is defined. */
  | { readonly kind: 'quoted'; readonly name: string; readonly position: Position }
  | { readonly kind: 'number'; readonly value: bigint; readonly position: Position }
  | { readonly kind: 'punctuation'; readonly symbol: Punctuation; readonly position: Position }
  | { readonly kind: 'end'; readonly position: Position }

const NAME = /^[A-Za-z][A-Za-z0-9]*(?:-[A-Za-z0-9]+)*\??/
const QUOTED_NAME = /^[A-Z][A-Z0-9]*(?:-[A-Z0-9]+)*\??$/

/** How a token reads in an error message. */
export function describeToken(token: Token): string {
  switch (token.kind) {
    case 'keyword':
      return token.word
    case 'name':
      return token.name
    case 'quoted':
      return `"${token.name}"`
    case 'number':
      return token.value.toString()
    case 'punctuation':
      return `"${token.symbol}"`
    case 'end':
      return 'the end of the program'
  }
}

/**
 * Breaks program text into tokens.
 *
 * Spacing and line breaks mean nothing, and neither does case: `loop` is
 * the same as `LOOP`. The assignment arrow can be typed as <= or as ⇐, and
 * the multiplication sign as × or as *.
 */
export function tokenize(source: string): Result<Token[], SyntaxProblem> {
  const tokens: Token[] = []
  let index = 0
  let line = 1
  let column = 1

  const advance = (length: number) => {
    for (let i = 0; i < length; i += 1) {
      if (source[index + i] === '\n') {
        line += 1
        column = 1
      } else {
        column += 1
      }
    }
    index += length
  }

  while (index < source.length) {
    const rest = source.slice(index)
    const position: Position = { line, column }
    const character = rest[0] ?? ''

    if (/\s/.test(character)) {
      advance(1)
      continue
    }

    if (character === '"' || character === '“' || character === '”') {
      const close = rest.slice(1).search(/["“”\n]/)
      const closing = close === -1 ? undefined : rest[close + 1]

      if (closing === undefined || closing === '\n') {
        return err({
          position,
          message: "This quotation mark is never closed. A procedure's name goes between a pair of them, all on one line.",
        })
      }

      const name = rest.slice(1, close + 1).trim().toUpperCase()

      if (!QUOTED_NAME.test(name)) {
        return err({
          position,
          message: `"${name}" won't do as a procedure name. A name starts with a letter and is made of letters, digits, and hyphens, with an optional question mark at the very end.`,
        })
      }

      tokens.push({ kind: 'quoted', name, position })
      advance(close + 2)
      continue
    }

    const digits = /^[0-9]+/.exec(rest)
    if (digits) {
      tokens.push({ kind: 'number', value: BigInt(digits[0]), position })
      advance(digits[0].length)
      continue
    }

    const word = NAME.exec(rest)
    if (word) {
      const upper = word[0].toUpperCase()
      // A question mark belongs to a name, never to a keyword.
      const bare = upper.endsWith('?') ? upper.slice(0, -1) : upper

      if ((KEYWORDS as readonly string[]).includes(upper)) {
        tokens.push({ kind: 'keyword', word: upper as Keyword, position })
        advance(word[0].length)
      } else if ((KEYWORDS as readonly string[]).includes(bare)) {
        tokens.push({ kind: 'keyword', word: bare as Keyword, position })
        advance(word[0].length - 1)
      } else {
        tokens.push({ kind: 'name', name: upper, position })
        advance(word[0].length)
      }
      continue
    }

    if (rest.startsWith('<=') || character === '⇐' || character === '←') {
      tokens.push({ kind: 'punctuation', symbol: '<=', position })
      advance(character === '<' ? 2 : 1)
      continue
    }

    const symbol = character === '*' ? '×' : character
    if ((PUNCTUATION as readonly string[]).includes(symbol)) {
      tokens.push({ kind: 'punctuation', symbol: symbol as Punctuation, position })
      advance(1)
      continue
    }

    return err({
      position,
      message:
        character === '-'
          ? 'There is no minus sign in this language. Addition and multiplication are the only arithmetic it starts with, and subtraction has to be built from them.'
          : character === '/'
            ? 'There is no division sign in this language. Addition and multiplication are the only arithmetic it starts with, and division has to be built from them.'
            : `"${character}" isn't something this language uses.`,
    })
  }

  tokens.push({ kind: 'end', position: { line, column } })
  return ok(tokens)
}

import type { ToolbarSymbol } from '../../shared/FormulaInput'

/** The symbols of austere TNT. There's no b through e here, since they have no codons. */
export const AUSTERE_TOOLBAR: readonly ToolbarSymbol[] = [
  { symbol: '0', name: 'Zero' },
  { symbol: 'S', name: 'S (successor of)' },
  { symbol: 'a', name: 'a' },
  { symbol: '′', name: 'Prime' },
  { symbol: '+', name: 'Plus' },
  { symbol: '·', name: 'Dot (times)' },
  { symbol: '(', name: 'Opening parenthesis' },
  { symbol: ')', name: 'Closing parenthesis' },
  { symbol: '=', name: 'Equals' },
  { symbol: '~', name: 'Tilde (not)' },
  { symbol: '∧', name: 'Wedge (and)' },
  { symbol: '∨', name: 'Vee (or)' },
  { symbol: '⊃', name: 'Horseshoe (if-then)' },
  { symbol: '∀', name: 'For all' },
  { symbol: '∃', name: 'There exists' },
  { symbol: ':', name: 'Colon' },
  { symbol: '<', name: 'Opening angle bracket' },
  { symbol: '>', name: 'Closing angle bracket' },
]

export const AUSTERE_HINT =
  'Or just type. A capital A becomes ∀, a capital E becomes ∃, -> becomes ⊃, & becomes ∧, | becomes ∨, * becomes ·, and an apostrophe becomes ′.'

/** A whole number with commas, however long. */
export const withCommas = (value: bigint | number) => value.toLocaleString('en-US')

/** A run of digits broken into threes, so the codons can be picked out by eye. */
export const inThrees = (digits: string) => digits.replace(/(\d{3})(?=\d)/g, '$1 ')

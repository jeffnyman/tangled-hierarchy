import { formatTerm, RULE_NAMES, ruleOf, type Justification, type Option } from '../../../systems/tnt'
import type { ToolbarSymbol } from '../../shared/FormulaInput'

/** Where a line came from, in a few words. Lines are numbered from one, the way they're shown. */
export function describeJustification(justification: Justification): string {
  switch (justification.kind) {
    case 'premise':
      return 'Premise'
    case 'fantasy':
      return justification.premise === justification.conclusion
        ? `Fantasy rule, line ${justification.premise + 1}`
        : `Fantasy rule, lines ${justification.premise + 1} to ${justification.conclusion + 1}`
    case 'axiom':
      return `Axiom ${justification.axiom}`
    case 'carry-over':
      return `Carry-over of line ${justification.line + 1}`
    case 'joining':
      return justification.left === justification.right
        ? `Joining, line ${justification.left + 1} with itself`
        : `Joining, lines ${justification.left + 1} and ${justification.right + 1}`
    case 'detachment':
      return `Detachment, lines ${justification.premise + 1} and ${justification.implication + 1}`
    case 'specification':
      return `Specification, line ${justification.line + 1}, with ${formatTerm(justification.term)}`
    case 'generalization':
      return `Generalization on ${justification.variable}, line ${justification.line + 1}`
    case 'existence':
      return `Existence, line ${justification.line + 1}`
    case 'transitivity':
      return `Transitivity, lines ${justification.first + 1} and ${justification.second + 1}`
    case 'induction':
      return `Induction, lines ${justification.step + 1} and ${justification.base + 1}`
    case 'rewrite':
      return `${RULE_NAMES[justification.rule]}, line ${justification.line + 1}`
    case 'separation':
    case 'symmetry':
    case 'add-s':
    case 'drop-s':
      return `${RULE_NAMES[justification.kind]}, line ${justification.line + 1}`
  }
}

/** The rule behind one of the things that can be done with a line, and the other line it uses, if any. */
export function describeOption(option: Option, selected: number): string {
  const { move } = option
  const name = RULE_NAMES[ruleOf(move)]
  const other = (one: number, two: number) => (one === selected ? two : one) + 1

  switch (move.kind) {
    case 'joining':
      return `${name}, with line ${other(move.left, move.right)}`
    case 'detachment':
      return `${name}, with line ${other(move.premise, move.implication)}`
    case 'transitivity':
      return `${name}, with line ${other(move.first, move.second)}`
    case 'induction':
      return `${name}, with line ${other(move.step, move.base)}`
    case 'generalization':
      return `${name} on ${move.variable}`
    case 'specification':
      return `${name}, keeping ${formatTerm(move.term)}`
    default:
      return name
  }
}

export const TERM_TOOLBAR: readonly ToolbarSymbol[] = [
  { symbol: '0', name: 'Zero' },
  { symbol: 'S', name: 'S (successor of)' },
  { symbol: 'a', name: 'a' },
  { symbol: 'b', name: 'b' },
  { symbol: 'c', name: 'c' },
  { symbol: 'd', name: 'd' },
  { symbol: 'e', name: 'e' },
  { symbol: '′', name: 'Prime' },
  { symbol: '+', name: 'Plus' },
  { symbol: '·', name: 'Dot (times)' },
  { symbol: '(', name: 'Opening parenthesis' },
  { symbol: ')', name: 'Closing parenthesis' },
]

export const TOOLBAR: readonly ToolbarSymbol[] = [
  ...TERM_TOOLBAR,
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

export const SHORTHAND_HINT =
  'Or just type. A capital A becomes ∀, a capital E becomes ∃, -> becomes ⊃, & becomes ∧, | becomes ∨, * becomes ·, and an apostrophe becomes ′.'

export const TERM_HINT = 'Or just type. * becomes ·, a lowercase s becomes S, and an apostrophe becomes ′.'

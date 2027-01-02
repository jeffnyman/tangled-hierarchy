import { RULE_NAMES, type Justification, type Option } from '../../../systems/prop-calc'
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
    case 'carry-over':
      return `Carry-over of line ${justification.line + 1}`
    case 'joining':
      return justification.left === justification.right
        ? `Joining, line ${justification.left + 1} with itself`
        : `Joining, lines ${justification.left + 1} and ${justification.right + 1}`
    case 'separation':
      return `Separation, line ${justification.line + 1}`
    case 'detachment':
      return `Detachment, lines ${justification.premise + 1} and ${justification.implication + 1}`
    case 'rewrite':
      return `${RULE_NAMES[justification.rule]}, line ${justification.line + 1}`
  }
}

/** The name of the rule behind one of the things that can be done with a line. */
export function describeOption(option: Option): string {
  const { move } = option

  switch (move.kind) {
    case 'carry-over':
      return 'Carry-over'
    case 'separation':
      return 'Separation'
    case 'joining':
      return 'Joining'
    case 'detachment':
      return 'Detachment'
    case 'rewrite':
      return RULE_NAMES[move.rule]
  }
}

export const TOOLBAR: readonly ToolbarSymbol[] = [
  { symbol: '<', name: 'Opening angle bracket' },
  { symbol: '>', name: 'Closing angle bracket' },
  { symbol: 'P', name: 'P' },
  { symbol: 'Q', name: 'Q' },
  { symbol: 'R', name: 'R' },
  { symbol: '′', name: 'Prime' },
  { symbol: '~', name: 'Tilde (not)' },
  { symbol: '∧', name: 'Wedge (and)' },
  { symbol: '∨', name: 'Vee (or)' },
  { symbol: '⊃', name: 'Horseshoe (if-then)' },
]

export const SHORTHAND_HINT =
  "Or just type. -> becomes ⊃, & becomes ∧, | becomes ∨, and an apostrophe becomes ′."

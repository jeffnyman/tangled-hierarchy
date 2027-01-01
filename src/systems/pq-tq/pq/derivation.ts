import { applyRule, axiom, type RuleError } from './rules'
import { err, ok, type Result } from '../../shared/result'
import type { PqString } from './strings'

/**
 * One string in a derivation, with a pointer back to the string it came from.
 *
 * Unlike the MIU-system there's never a choice to make here. One rule, and it
 * applies in exactly one way. So a derivation is a straight line from an
 * axiom, and the only decision is which axiom to start from.
 */
export interface PqDerivationNode {
  readonly string: PqString
  readonly parent: PqDerivationNode | null
  readonly step: 'axiom' | 'rule'
  /** How many times the rule has been applied since the axiom. */
  readonly depth: number
}

export function startFromAxiom(x: number): PqDerivationNode {
  return { string: axiom(x), parent: null, step: 'axiom', depth: 0 }
}

export function extend(node: PqDerivationNode): Result<PqDerivationNode, RuleError> {
  const next = applyRule(node.string)
  if (!next.ok) return err(next.error)
  return ok({ string: next.value, parent: node, step: 'rule', depth: node.depth + 1 })
}

/** Every node from the axiom down to this one, in order. */
export function pathTo(node: PqDerivationNode): PqDerivationNode[] {
  const path: PqDerivationNode[] = []
  for (let current: PqDerivationNode | null = node; current; current = current.parent) {
    path.unshift(current)
  }
  return path
}

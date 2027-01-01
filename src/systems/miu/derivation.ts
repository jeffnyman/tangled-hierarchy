import type { RuleApplication } from './rules'
import { AXIOM, type MiuString } from './strings'

/**
 * One string in a derivation, with a pointer back to the string it came from.
 *
 * Nodes never change once made. Following the parent pointers from any node
 * gets you back to the axiom, which is what makes backtracking cheap.
 */
export interface DerivationNode {
  readonly id: number
  readonly string: MiuString
  readonly parent: DerivationNode | null
  /** The move that produced this string. Null only for the axiom. */
  readonly step: RuleApplication | null
  /** How many rule applications it took to get here from the axiom. */
  readonly depth: number
}

/** Everything derived so far. A node's id is its index in `nodes`. */
export interface DerivationTree {
  readonly nodes: readonly DerivationNode[]
}

export function startDerivation(axiom: MiuString = AXIOM): DerivationTree {
  return { nodes: [{ id: 0, string: axiom, parent: null, step: null, depth: 0 }] }
}

export function rootOf(tree: DerivationTree): DerivationNode {
  const root = tree.nodes[0]
  if (!root) throw new Error('A derivation tree always has an axiom at its root.')
  return root
}

export function childrenOf(tree: DerivationTree, node: DerivationNode): DerivationNode[] {
  return tree.nodes.filter((candidate) => candidate.parent === node)
}

/**
 * Adds the result of a move beneath a node, returning a new tree.
 *
 * If that exact move was already made from that node, nothing is added and
 * the existing node comes back, so retracing your steps doesn't grow the tree.
 */
export function grow(
  tree: DerivationTree,
  parent: DerivationNode,
  step: RuleApplication,
): { readonly tree: DerivationTree; readonly node: DerivationNode } {
  const existing = childrenOf(tree, parent).find(
    (child) => child.step !== null && sameMove(child.step, step),
  )

  if (existing) return { tree, node: existing }

  const node: DerivationNode = {
    id: tree.nodes.length,
    string: step.result,
    parent,
    step,
    depth: parent.depth + 1,
  }

  return { tree: { nodes: [...tree.nodes, node] }, node }
}

/** The derivation of a node: every node from the axiom down to it, in order. */
export function pathTo(node: DerivationNode): DerivationNode[] {
  const path: DerivationNode[] = []
  for (let current: DerivationNode | null = node; current; current = current.parent) {
    path.unshift(current)
  }
  return path
}

function sameMove(a: RuleApplication, b: RuleApplication): boolean {
  if (a.rule !== b.rule) return false
  const aPosition = 'position' in a ? a.position : null
  const bPosition = 'position' in b ? b.position : null
  return aPosition === bPosition
}

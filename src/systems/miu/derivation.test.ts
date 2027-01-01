import { describe, expect, it } from 'vitest'
import { childrenOf, grow, pathTo, rootOf, startDerivation } from './derivation'
import { applicationsOf, type RuleApplication, type RuleNumber } from './rules'

function moveFrom(string: Parameters<typeof applicationsOf>[0], rule: RuleNumber): RuleApplication {
  const move = applicationsOf(string).find((candidate) => candidate.rule === rule)
  if (!move) throw new Error(`Rule ${rule} does not apply to ${string}.`)
  return move
}

describe('a derivation tree', () => {
  it('starts with just the axiom', () => {
    const tree = startDerivation()
    expect(tree.nodes).toHaveLength(1)
    expect(rootOf(tree)).toMatchObject({ string: 'MI', parent: null, step: null, depth: 0 })
  })

  it('grows without changing the tree it grew from', () => {
    const before = startDerivation()
    const root = rootOf(before)
    const { tree: after, node } = grow(before, root, moveFrom(root.string, 2))

    expect(before.nodes).toHaveLength(1)
    expect(after.nodes).toHaveLength(2)
    expect(node).toMatchObject({ id: 1, string: 'MII', parent: root, depth: 1 })
  })

  it('does not add the same move twice', () => {
    const start = startDerivation()
    const root = rootOf(start)
    const first = grow(start, root, moveFrom(root.string, 2))
    const second = grow(first.tree, root, moveFrom(root.string, 2))

    expect(second.tree).toBe(first.tree)
    expect(second.node).toBe(first.node)
  })

  it('branches when different moves are made from the same string', () => {
    const start = startDerivation()
    const root = rootOf(start)
    const one = grow(start, root, moveFrom(root.string, 1))
    const two = grow(one.tree, root, moveFrom(root.string, 2))

    expect(childrenOf(two.tree, root).map((child) => child.string)).toEqual(['MIU', 'MII'])
  })

  it('traces a node back to the axiom', () => {
    let tree = startDerivation()
    let node = rootOf(tree)

    for (const rule of [2, 2, 1] as const) {
      ;({ tree, node } = grow(tree, node, moveFrom(node.string, rule)))
    }

    expect(pathTo(node).map((step) => step.string)).toEqual(['MI', 'MII', 'MIIII', 'MIIIIU'])
    expect(node.depth).toBe(3)
  })
})

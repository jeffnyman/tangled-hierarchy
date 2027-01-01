import { describe, expect, it } from 'vitest'
import { pathTo } from '../core/system'
import { extend, startFromAxiom, type PqDerivationNode } from './system'

function extendTimes(node: PqDerivationNode, times: number): PqDerivationNode {
  let current = node
  for (let count = 0; count < times; count += 1) {
    const next = extend(current)
    if (!next.ok) throw new Error(next.error.message)
    current = next.value
  }
  return current
}

describe('a pq derivation', () => {
  it('starts at an axiom', () => {
    expect(startFromAxiom(2)).toEqual({ string: '--p-q---', parent: null, step: 'axiom', depth: 0 })
  })

  it('grows by one application of the rule, leaving the earlier node alone', () => {
    const start = startFromAxiom(2)
    const next = extendTimes(start, 1)

    expect(next).toMatchObject({ string: '--p--q----', parent: start, step: 'rule', depth: 1 })
    expect(start.string).toBe('--p-q---')
  })

  it('traces back to its axiom', () => {
    const node = extendTimes(startFromAxiom(2), 2)
    expect(pathTo(node).map((step) => step.string)).toEqual(['--p-q---', '--p--q----', '--p---q-----'])
  })
})

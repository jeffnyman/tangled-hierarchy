import { describe, expect, it } from 'vitest'
import { pathTo } from '../core/system'
import {
  analyze,
  applyRule,
  axiom,
  decide,
  extend,
  formString,
  groupsMultiply,
  isAxiom,
  parseTqString,
  startFromAxiom,
  tokenize,
  undoRule,
  type TqString,
} from './system'

const tq = (text: string) => text as TqString

describe('parseTqString', () => {
  it('accepts a string made only of t, q, and hyphens', () => {
    expect(parseTqString('--t---q------')).toEqual({ ok: true, value: '--t---q------' })
  })

  it('forgives whitespace, capital letters, and fancy dashes', () => {
    expect(parseTqString(' \u2013\u2013 T - Q -- ')).toEqual({ ok: true, value: '--t-q--' })
  })

  it('does not accept a p, which belongs to a different system', () => {
    const result = parseTqString('--p-q---')
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error.message).toBe(
        'The tq-system only has three symbols: t, q, and the hyphen. "p" (symbol 3) isn\'t one of them.',
      )
    }
  })
})

describe('tokenize and analyze', () => {
  it('groups runs of hyphens around the t and the q', () => {
    expect(tokenize(tq('--t---q------'))).toEqual([
      { kind: 'hyphens', count: 2 },
      { kind: 't' },
      { kind: 'hyphens', count: 3 },
      { kind: 'q' },
      { kind: 'hyphens', count: 6 },
    ])
  })

  it('reports the shape of a well-formed string', () => {
    expect(analyze(tq('--t---q------'))).toEqual({ ok: true, value: { x: 2, y: 3, z: 6 } })
  })

  it('names the t when explaining what is wrong', () => {
    const result = analyze(tq('--t--t--q--------'))
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error).toEqual({
        kind: 'extra-operator',
        message: 'A well-formed string has exactly one t. This one has 2.',
      })
    }
  })
})

describe('axiom', () => {
  it('builds xt-qx for a given x', () => {
    expect(axiom(1)).toBe('-t-q-')
    expect(axiom(2)).toBe('--t-q--')
    expect(axiom(5)).toBe('-----t-q-----')
  })

  it('needs at least one hyphen', () => {
    expect(() => axiom(0)).toThrow(RangeError)
  })

  it('is recognized by isAxiom, and near misses are not', () => {
    expect(isAxiom(tq('---t-q---'))).toBe(true)
    expect(isAxiom(tq('---t-q----'))).toBe(false)
    expect(isAxiom(tq('--t--q----'))).toBe(false)
  })
})

describe('applyRule', () => {
  it('adds a hyphen before the q and a copy of x at the end', () => {
    expect(applyRule(tq('--t-q--'))).toEqual({ ok: true, value: '--t--q----' })
    expect(applyRule(tq('---t--q------'))).toEqual({ ok: true, value: '---t---q---------' })
  })

  it('explains why it cannot apply to a string with the wrong shape', () => {
    const result = applyRule(tq('-q-t-'))
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error.message).toBe(
        'The rule only applies to a string with the shape x t y q z. In a well-formed string the t comes first and the q comes after it. Here the q is ahead of the t.',
      )
    }
  })
})

describe('undoRule', () => {
  it('is the reverse of applyRule', () => {
    expect(undoRule(tq('--t---q------'))).toEqual({ ok: true, value: '--t--q----' })
  })

  it('cannot shorten past a single hyphen in the middle', () => {
    const result = undoRule(tq('--t-q--'))
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error.kind).toBe('nothing-to-undo')
      expect(result.error.message).toContain('between the t and the q')
    }
  })

  it('cannot take away more hyphens than there are at the end', () => {
    const result = undoRule(tq('---t--q--'))
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error.message).toBe(
        "The rule can't have produced ---t--q--. It always leaves more hyphens after the q than there are before the t. Here there are 2 after and 3 before.",
      )
    }
  })
})

describe('a tq derivation', () => {
  it('runs in a straight line from an axiom', () => {
    let node = startFromAxiom(2)
    for (let step = 0; step < 2; step += 1) {
      const next = extend(node)
      if (!next.ok) throw new Error(next.error.message)
      node = next.value
    }
    expect(pathTo(node).map((step) => step.string)).toEqual(['--t-q--', '--t--q----', '--t---q------'])
  })
})

describe('decide', () => {
  it('recognizes an axiom without undoing anything', () => {
    expect(decide(tq('--t-q--'))).toEqual({
      kind: 'theorem',
      form: { x: 2, y: 1, z: 2 },
      trace: ['--t-q--'],
    })
  })

  it('walks a theorem back down to its axiom', () => {
    expect(decide(tq('--t---q------'))).toEqual({
      kind: 'theorem',
      form: { x: 2, y: 3, z: 6 },
      trace: ['--t---q------', '--t--q----', '--t-q--'],
    })
  })

  it('rejects a well-formed string with the wrong number of hyphens at the end', () => {
    const verdict = decide(tq('--t--q-----'))
    expect(verdict).toMatchObject({
      kind: 'not-a-theorem',
      reason: 'no-axiom-underneath',
      trace: ['--t--q-----', '--t-q---'],
    })
    if (verdict.kind === 'not-a-theorem' && verdict.reason === 'no-axiom-underneath') {
      expect(verdict.explanation).toBe(
        "Undo the rule once and you reach --t-q---, where it can't be undone any further. That isn't an axiom. The only axiom that starts with 2 hyphens is --t-q--.",
      )
    }
  })

  it('rejects a string that runs out of hyphens at the end first', () => {
    expect(decide(tq('---t---q----'))).toMatchObject({
      kind: 'not-a-theorem',
      reason: 'no-axiom-underneath',
      trace: ['---t---q----', '---t--q-'],
    })
  })

  it('rejects a string with the wrong shape', () => {
    expect(decide(tq('--t--t--q--------'))).toMatchObject({
      kind: 'not-a-theorem',
      reason: 'not-well-formed',
    })
  })

  it('agrees with "the first group times the second gives the third" on every small string', () => {
    for (let x = 1; x <= 6; x += 1) {
      for (let y = 1; y <= 6; y += 1) {
        for (let z = 1; z <= 37; z += 1) {
          const form = { x, y, z }
          const string = formString(form)
          expect(decide(string).kind === 'theorem', string).toBe(groupsMultiply(form))
        }
      }
    }
  })
})

import { describe, expect, it } from 'vitest'
import { decide, groupsAddUp } from './system'
import { extend, startFromAxiom } from './system'
import { formString, type PqString } from './system'

const pq = (text: string) => text as PqString

describe('decide', () => {
  it('recognizes an axiom without undoing anything', () => {
    expect(decide(pq('--p-q---'))).toEqual({
      kind: 'theorem',
      form: { x: 2, y: 1, z: 3 },
      trace: ['--p-q---'],
    })
  })

  it('walks a theorem back down to its axiom', () => {
    expect(decide(pq('--p---q-----'))).toEqual({
      kind: 'theorem',
      form: { x: 2, y: 3, z: 5 },
      trace: ['--p---q-----', '--p--q----', '--p-q---'],
    })
  })

  it('rejects a string with the wrong shape', () => {
    expect(decide(pq('--p--p--q------'))).toMatchObject({
      kind: 'not-a-theorem',
      reason: 'not-well-formed',
      formError: { kind: 'extra-operator' },
    })
  })

  it('rejects a well-formed string with too few hyphens at the end', () => {
    const verdict = decide(pq('--p--q---'))
    expect(verdict).toMatchObject({
      kind: 'not-a-theorem',
      reason: 'no-axiom-underneath',
      trace: ['--p--q---', '--p-q--'],
    })
    if (verdict.kind === 'not-a-theorem' && verdict.reason === 'no-axiom-underneath') {
      expect(verdict.explanation).toBe(
        "Undo the rule once and you reach --p-q--, where it can't be undone any further. That isn't an axiom. The only axiom that starts with 2 hyphens is --p-q---.",
      )
    }
  })

  it('rejects a well-formed string with too many hyphens at the end', () => {
    expect(decide(pq('-p-q----'))).toMatchObject({
      kind: 'not-a-theorem',
      reason: 'no-axiom-underneath',
      trace: ['-p-q----'],
    })
  })

  it('rejects a string that runs out of hyphens at the end first', () => {
    expect(decide(pq('-p---q--'))).toMatchObject({
      kind: 'not-a-theorem',
      reason: 'no-axiom-underneath',
      trace: ['-p---q--', '-p--q-'],
    })
  })

  it('says every derived string is a theorem', () => {
    for (let x = 1; x <= 6; x += 1) {
      let node = startFromAxiom(x)
      for (let step = 0; step < 6; step += 1) {
        expect(decide(node.string).kind, node.string).toBe('theorem')
        const next = extend(node)
        if (!next.ok) throw new Error(next.error.message)
        node = next.value
      }
    }
  })

  it('agrees with "the first two groups add up to the third" on every small string', () => {
    for (let x = 1; x <= 7; x += 1) {
      for (let y = 1; y <= 7; y += 1) {
        for (let z = 1; z <= 15; z += 1) {
          const form = { x, y, z }
          const string = formString(form)
          expect(decide(string).kind === 'theorem', string).toBe(groupsAddUp(form))
        }
      }
    }
  })
})

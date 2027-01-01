import type { Move } from '../../../systems/miu'

/** A move in plain words, for buttons and derivation rows. */
export function describeMove(move: Move): string {
  switch (move.rule) {
    case 1:
      return 'add a U to the end'
    case 2:
      return 'double everything after the M'
    case 3:
      return `replace the III at symbols ${move.position + 1}–${move.position + 3} with a U`
    case 4:
      return `drop the UU at symbols ${move.position + 1}–${move.position + 2}`
  }
}

/** The remainder line shown next to every string. */
export function describeICount(count: number): string {
  const noun = count === 1 ? 'I' : "I's"
  return `${count} ${noun}, remainder ${count % 3} when divided by 3`
}

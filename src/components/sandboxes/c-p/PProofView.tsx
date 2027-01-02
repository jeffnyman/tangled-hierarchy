import { readForm, type Move, type Proof } from '../../../systems/c-p/p'

/** Where a line came from, in a few words. Lines are numbered from one, the way they're shown. */
export function justification(move: Move): string {
  switch (move.kind) {
    case 'dnd-axiom':
      return 'Axiom (xyDNDx)'
    case 'prime-axiom':
      return 'Axiom'
    case 'rule-1':
      return `Rule 1 on line ${move.from + 1}`
    case 'rule-2':
      return `Rule 2 on line ${move.from + 1}`
    case 'rule-3':
      return `Rule 3 on lines ${move.df + 1} and ${move.dnd + 1}`
    case 'rule-4':
      return `Rule 4 on line ${move.from + 1}`
  }
}

interface PProofViewProps {
  readonly proof: Proof
  /** When set, each line also shows what it says with hyphens read as numbers. */
  readonly showMeaning: boolean
}

/**
 * A derivation in the P-system, one numbered line at a time, each with the
 * axiom or rule that put it there.
 */
export function PProofView({ proof, showMeaning }: PProofViewProps) {
  return (
    <div role="list" className="space-y-1 font-sans text-sm leading-snug">
      {proof.map((line, index) => (
        <div key={line.string} role="listitem" className="grid grid-cols-[1.75rem_1fr] gap-x-2">
          <span className="text-right text-stone-400">{index + 1}.</span>
          <span className="min-w-0">
            <span className="block font-mono tracking-widest break-all text-stone-900">
              {line.string}
            </span>
            <span className="block text-xs text-stone-500">
              {justification(line.move)}
              {showMeaning && ` · “${readForm(line.form)}”`}
            </span>
          </span>
        </div>
      ))}
    </div>
  )
}

import { isTheorem, isUsable, readAloud, type Proof } from '../../../systems/prop-calc'
import { FantasyLinesView } from '../../shared/FantasyLinesView'
import { describeJustification } from './describe'

interface ProofViewProps {
  readonly proof: Proof
  /** When set, each line also shows how it reads with the symbols taken as words. */
  readonly showWords: boolean
  /** The line that's been picked out, if any. */
  readonly selected?: number | null
  /** When given, lines can be clicked. */
  readonly onSelect?: (index: number) => void
  /** Grays out lines that can't be used from where the derivation is now. */
  readonly dimUnreachable?: boolean
}

/** A derivation in the Propositional Calculus, fantasies indented. */
export function ProofView({ proof, showWords, selected, onSelect, dimUnreachable = false }: ProofViewProps) {
  return (
    <FantasyLinesView
      selected={selected}
      onSelect={onSelect}
      lines={proof.lines.map((line, index) => ({
        text: line.text,
        depth: line.scope.length,
        note: describeJustification(line.justification),
        isTheorem: isTheorem(line),
        opens: line.justification.kind === 'premise',
        closes: line.justification.kind === 'fantasy',
        dim: dimUnreachable && !isUsable(proof, index),
        words: showWords ? readAloud(line.formula) : undefined,
      }))}
    />
  )
}

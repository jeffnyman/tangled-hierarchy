import type { Codon } from '../../../systems/tnt'

interface CodonsViewProps {
  readonly codons: readonly Codon[]
  /** The codon to point out as the one that's wrong, if any. */
  readonly flagged?: number
}

/**
 * A string with its Gödel number underneath, each codon directly below
 * the symbol it stands for. The punctuation codon has no symbol, so the
 * space above it is left empty.
 */
export function CodonsView({ codons, flagged }: CodonsViewProps) {
  const spelled = codons.map(({ symbol }) => symbol ?? ', then ').join('')
  const number = codons.map(({ codon }) => codon).join(' ')

  return (
    <span className="inline-flex flex-wrap gap-y-2 font-mono" aria-label={`${spelled}, numbered ${number}`}>
      {codons.map(({ symbol, codon }, index) => (
        <span
          key={index}
          aria-hidden="true"
          className={`inline-flex w-[2.4em] flex-col items-center rounded ${index === flagged ? 'bg-red-100' : ''}`}
        >
          <span className="h-[1.6em] text-lg text-stone-900">{symbol ?? ''}</span>
          <span className={`text-sm ${symbol === null ? 'text-amber-700' : 'text-sky-800'}`}>{codon}</span>
        </span>
      ))}
    </span>
  )
}

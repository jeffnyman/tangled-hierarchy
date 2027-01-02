import { Fragment } from 'react'
import { isTheorem, isUsable, readAloud, type Proof } from '../../../systems/prop-calc'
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

/**
 * A derivation, with each fantasy indented one step further than the
 * reality it was pushed from, and a square bracket where each one opens
 * and closes.
 */
export function ProofView({
  proof,
  showWords,
  selected = null,
  onSelect,
  dimUnreachable = false,
}: ProofViewProps) {
  return (
    <div role="list" className="font-sans text-sm leading-snug">
      {proof.lines.map((line, index) => {
        const { justification } = line
        const depth = line.scope.length
        const dim = dimUnreachable && !isUsable(proof, index)

        const content = (
          <>
            <span className="text-right text-stone-400">{index + 1}.</span>
            <Indent depth={depth} />
            <span className="min-w-0 py-0.5">
              <span
                className={`block font-mono tracking-wider break-all ${dim ? 'text-stone-400' : 'text-stone-900'}`}
              >
                {line.text}
              </span>
              <span className="block text-xs text-stone-500">
                {describeJustification(justification)}
                {isTheorem(line) && <span className="font-semibold text-emerald-800"> · theorem</span>}
                {showWords && ` · “${readAloud(line.formula)}”`}
              </span>
            </span>
          </>
        )

        const rowClass = 'grid w-full grid-cols-[1.75rem_auto_1fr] gap-x-2 rounded px-1 text-left'

        return (
          <Fragment key={index}>
            {justification.kind === 'premise' && <Bracket symbol="[" note="push" depth={depth - 1} />}
            {justification.kind === 'fantasy' && <Bracket symbol="]" note="pop" depth={depth} />}
            <div role="listitem">
              {onSelect ? (
                <button
                  type="button"
                  onClick={() => onSelect(index)}
                  aria-current={selected === index ? 'true' : undefined}
                  className={`${rowClass} hover:bg-stone-200 aria-[current=true]:bg-amber-100`}
                >
                  {content}
                </button>
              ) : (
                <div className={rowClass}>{content}</div>
              )}
            </div>
          </Fragment>
        )
      })}
    </div>
  )
}

/** One vertical rule for each fantasy a line is inside. */
function Indent({ depth }: { readonly depth: number }) {
  return (
    <span className="flex">
      {Array.from({ length: depth }, (_, level) => (
        <span key={level} className="ml-1 w-3 border-l-2 border-stone-300" />
      ))}
    </span>
  )
}

interface BracketProps {
  readonly symbol: string
  readonly note: string
  readonly depth: number
}

function Bracket({ symbol, note, depth }: BracketProps) {
  return (
    <div className="grid grid-cols-[1.75rem_auto_1fr] gap-x-2 px-1 text-stone-500">
      <span />
      <Indent depth={depth} />
      <span>
        <span className="font-mono">{symbol}</span>
        <span className="ml-2 text-xs">{note}</span>
      </span>
    </div>
  )
}

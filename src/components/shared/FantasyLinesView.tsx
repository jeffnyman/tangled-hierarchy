import { Fragment } from 'react'

/** One line of a derivation, ready to be shown. */
export interface FantasyLine {
  /** The formula, written out. */
  readonly text: string
  /** How many fantasies the line sits inside. */
  readonly depth: number
  /** Where the line came from, in a few words. */
  readonly note: string
  readonly isTheorem: boolean
  /** The line is the premise of a fantasy, so a push comes just before it. */
  readonly opens: boolean
  /** The line is what a fantasy produced, so a pop comes just before it. */
  readonly closes: boolean
  /** Grayed out, because it can't be used from where the derivation is now. */
  readonly dim?: boolean
  /** How the line reads with the symbols taken as words. */
  readonly words?: string
}

interface FantasyLinesViewProps {
  readonly lines: readonly FantasyLine[]
  /** The line that's been picked out, if any. */
  readonly selected?: number | null
  /** When given, lines can be clicked. */
  readonly onSelect?: (index: number) => void
}

/**
 * A derivation in a system that has the fantasy rule, with each fantasy
 * indented one step further than the reality it was pushed from, and a
 * square bracket where each one opens and closes.
 */
export function FantasyLinesView({ lines, selected = null, onSelect }: FantasyLinesViewProps) {
  return (
    <div role="list" className="font-sans text-sm leading-snug">
      {lines.map((line, index) => {
        const content = (
          <>
            <span className="text-right text-stone-400">{index + 1}.</span>
            <Indent depth={line.depth} />
            <span className="min-w-0 py-0.5">
              <span
                className={`block font-mono tracking-wider break-all ${line.dim ? 'text-stone-400' : 'text-stone-900'}`}
              >
                {line.text}
              </span>
              <span className="block text-xs text-stone-500">
                {line.note}
                {line.isTheorem && <span className="font-semibold text-emerald-800"> · theorem</span>}
                {line.words !== undefined && ` · “${line.words}”`}
              </span>
            </span>
          </>
        )

        const rowClass = 'grid w-full grid-cols-[1.75rem_auto_1fr] gap-x-2 rounded px-1 text-left'

        return (
          <Fragment key={index}>
            {line.opens && <Bracket symbol="[" note="push" depth={line.depth - 1} />}
            {line.closes && <Bracket symbol="]" note="pop" depth={line.depth} />}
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

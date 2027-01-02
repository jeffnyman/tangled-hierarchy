import { useState } from 'react'
import {
  decide,
  format,
  MAX_ATOMS,
  normalizeInput,
  parseFormula,
  readAloud,
  type Formula,
  type Verdict,
} from '../../../systems/prop-calc'
import { FormulaInput } from '../../shared/FormulaInput'
import { SHORTHAND_HINT, TOOLBAR } from './describe'
import { TruthTableView } from './TruthTableView'

const EXAMPLES = ['<P∨~P>', '<P⊃Q>', '<<P⊃Q>⊃<~Q⊃~P>>', '<<P⊃Q>⊃<Q⊃P>>', '<<P∧~P>⊃Q>', 'P∧Q']

/** Tables with more rows than this are summed up rather than printed. */
const MOST_ROWS_SHOWN = 16

interface TheoremCheckerProps {
  readonly showWords: boolean
}

export function TheoremChecker({ showWords }: TheoremCheckerProps) {
  const [input, setInput] = useState(EXAMPLES[0] ?? '')
  const parsed = parseFormula(input)

  return (
    <section
      aria-labelledby="prop-calc-checker"
      className="rounded-lg border border-stone-300 bg-white p-5"
    >
      <h2
        id="prop-calc-checker"
        className="text-sm font-semibold tracking-wide text-stone-500 uppercase"
      >
        Is it a theorem?
      </h2>

      <div className="mt-3">
        <FormulaInput
          label="Type any formula"
          value={input}
          onChange={setInput}
          normalize={normalizeInput}
          symbols={TOOLBAR}
          hint={SHORTHAND_HINT}
        />
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
        <span className="text-stone-600">Or try one of these:</span>
        {EXAMPLES.map((example) => (
          <button
            key={example}
            type="button"
            onClick={() => setInput(example)}
            className="rounded border border-stone-300 px-2 py-0.5 font-mono tracking-wider hover:bg-stone-100"
          >
            {example}
          </button>
        ))}
      </div>

      <div aria-live="polite" className="mt-4 text-sm leading-relaxed">
        {parsed.ok ? (
          <Answer formula={parsed.value} verdict={decide(parsed.value)} showWords={showWords} />
        ) : (
          <p className="text-red-800">
            <strong>Not well-formed.</strong> {parsed.error.message}
          </p>
        )}
      </div>
    </section>
  )
}

interface AnswerProps {
  readonly formula: Formula
  readonly verdict: Verdict
  readonly showWords: boolean
}

function Answer({ formula, verdict, showWords }: AnswerProps) {
  const text = format(formula)

  return (
    <div className="space-y-3">
      {showWords && <p className="text-stone-600">It reads: “{readAloud(formula)}.”</p>}
      <VerdictText verdict={verdict} />
      {verdict.kind !== 'too-many-atoms' &&
        (verdict.table.rows.length <= MOST_ROWS_SHOWN ? (
          <TruthTableView
            table={verdict.table}
            formula={text}
            highlight={verdict.kind === 'not-a-theorem' ? verdict.counterexample : undefined}
          />
        ) : (
          <p className="text-xs text-stone-600">
            The table has {verdict.table.rows.length} rows, which is more than I'm going to print
            here.
          </p>
        ))}
    </div>
  )
}

function VerdictText({ verdict }: { readonly verdict: Verdict }) {
  if (verdict.kind === 'too-many-atoms') {
    return (
      <p>
        <strong>No verdict.</strong> This formula has {verdict.atoms} different atoms, and the table
        doubles in size with each one. This box stops at {MAX_ATOMS}.
      </p>
    )
  }

  if (verdict.kind === 'theorem') {
    return (
      <p>
        <strong>A theorem.</strong> Whatever you make of the atoms, it comes out true. Every formula
        like that can be derived, though the table won't tell you how.
      </p>
    )
  }

  const { atoms } = verdict.table
  const setting = atoms
    .map((name, index) => `${name} ${verdict.counterexample.values[index] ? 'true' : 'false'}`)
    .join(atoms.length === 2 ? ' and ' : ', ')

  return (
    <p>
      <strong>Not a theorem.</strong> Make {setting}, and it comes out false. The rules can never
      produce a formula that does that.
    </p>
  )
}

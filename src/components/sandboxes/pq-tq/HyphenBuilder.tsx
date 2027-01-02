import { useState, type ReactNode } from 'react'
import { readTokens, type Interpretation } from '../../../systems/pq-tq/core/interpretation'
import {
  pathTo,
  type DerivationNode,
  type HyphenSystem,
  type Operator,
} from '../../../systems/pq-tq/core/system'
import { HyphenStringView } from './HyphenStringView'

interface HyphenBuilderProps<Op extends Operator, S extends string> {
  readonly system: HyphenSystem<Op, S>
  readonly interpretation: Interpretation | null
  /** What to call the panel. */
  readonly heading?: string
  /** Something extra to show under the current string, such as what another system makes of it. */
  readonly footer?: (current: S) => ReactNode
}

const MAX_AXIOM = 20
const DEFAULT_LENGTH_CAP = 60
const MIN_LENGTH_CAP = 10
const MAX_LENGTH_CAP = 200

export function HyphenBuilder<Op extends Operator, S extends string>({
  system,
  interpretation,
  heading = 'Make a theorem',
  footer,
}: HyphenBuilderProps<Op, S>) {
  const [x, setX] = useState(2)
  const [current, setCurrent] = useState<DerivationNode<S>>(() => system.startFromAxiom(2))
  const [lengthCap, setLengthCap] = useState(DEFAULT_LENGTH_CAP)

  const headingId = `${system.name}-builder`
  const path = pathTo(current)
  const next = system.extend(current)
  const tooLong = next.ok && next.value.string.length > lengthCap

  function chooseAxiom(value: number) {
    if (!Number.isFinite(value)) return
    const chosen = Math.min(MAX_AXIOM, Math.max(1, Math.round(value)))
    setX(chosen)
    setCurrent(system.startFromAxiom(chosen))
  }

  return (
    <section aria-labelledby={headingId} className="rounded-lg border border-stone-300 bg-white p-5">
      <h2 id={headingId} className="text-sm font-semibold tracking-wide text-stone-500 uppercase">
        {heading}
      </h2>

      <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
        <dt className="text-stone-500">Axioms</dt>
        <dd className="font-mono tracking-wider">{system.axiomPattern}</dd>
        <dt className="text-stone-500">Rule</dt>
        <dd>
          <span className="font-mono tracking-wider">{system.rulePattern}</span>
          <span className="block text-xs text-stone-600">{system.ruleSummary}</span>
        </dd>
      </dl>

      <label className="mt-4 flex flex-wrap items-center gap-2 text-sm">
        Start from the axiom with
        <input
          type="number"
          min={1}
          max={MAX_AXIOM}
          value={x}
          onChange={(event) => chooseAxiom(event.target.valueAsNumber)}
          className="w-16 rounded border border-stone-300 px-2 py-1 font-mono"
        />
        {x === 1 ? 'hyphen' : 'hyphens'} for x
      </label>
      <p className="mt-1 text-xs text-stone-600">
        Changing this starts a new derivation. There are infinitely many axioms, but this box stops at{' '}
        {MAX_AXIOM}.
      </p>

      <div aria-live="polite" className="mt-5 min-h-16 overflow-x-auto">
        <HyphenStringView
          tokens={system.tokenize(current.string)}
          interpretation={interpretation}
          size="large"
        />
      </div>

      <div className="mt-3 flex flex-wrap gap-2 text-sm">
        <button
          type="button"
          onClick={() => next.ok && setCurrent(next.value)}
          disabled={!next.ok || tooLong}
          className="rounded bg-stone-800 px-3 py-1.5 font-semibold text-white hover:bg-stone-700 disabled:opacity-40 disabled:hover:bg-stone-800"
        >
          Apply the rule
        </button>
        <button
          type="button"
          onClick={() => current.parent && setCurrent(current.parent)}
          disabled={!current.parent}
          className="rounded border border-stone-300 px-3 py-1.5 hover:bg-stone-100 disabled:opacity-40 disabled:hover:bg-transparent"
        >
          Back up a step
        </button>
      </div>
      {tooLong && (
        <p className="mt-2 text-xs text-stone-600">
          Applying the rule again would make a string of {next.value.string.length} symbols, and the
          limit is {lengthCap}.
        </p>
      )}

      {footer?.(current.string)}

      <h3 className="mt-5 text-sm font-semibold">How you got here</h3>
      <ol className="mt-2 space-y-1">
        {path.map((node, index) => (
          <li key={node.depth}>
            <button
              type="button"
              onClick={() => setCurrent(node)}
              aria-current={node === current ? 'step' : undefined}
              className="grid w-full grid-cols-[1.5rem_1fr] gap-x-2 rounded px-2 py-1 text-left text-sm hover:bg-stone-100 aria-[current=step]:bg-amber-100"
            >
              <span className="text-stone-400">{index + 1}.</span>
              <span className="min-w-0">
                <span className="block font-mono tracking-widest break-all">{node.string}</span>
                <span className="block text-xs text-stone-500">
                  {node.step === 'axiom' ? `The axiom for x = ${x}` : 'The rule'}
                  {interpretation &&
                    ` · “${readTokens(system.tokenize(node.string), interpretation)}”`}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ol>

      <label className="mt-4 flex flex-wrap items-center gap-2 text-xs text-stone-600">
        Longest string allowed
        <input
          type="number"
          min={MIN_LENGTH_CAP}
          max={MAX_LENGTH_CAP}
          value={lengthCap}
          onChange={(event) => {
            const value = event.target.valueAsNumber
            if (Number.isFinite(value)) {
              setLengthCap(Math.min(MAX_LENGTH_CAP, Math.max(MIN_LENGTH_CAP, Math.round(value))))
            }
          }}
          className="w-20 rounded border border-stone-300 px-2 py-1 font-mono"
        />
        symbols
      </label>
    </section>
  )
}

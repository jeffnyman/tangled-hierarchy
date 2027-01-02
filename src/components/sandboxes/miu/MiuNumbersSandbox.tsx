import { useState } from 'react'
import {
  ARITHMETIC_RULES,
  arithmeticApplicationsOf,
  applicationsOf,
  grow,
  pathTo,
  rootOf,
  RULES,
  startDerivation,
  toNumber,
  type DerivationTree,
  type RuleApplication,
} from '../../../systems/miu'
import { describeMove } from './describe'
import { ProducibleChecker } from './ProducibleChecker'
import { StringOverNumber } from './StringOverNumber'

const DEFAULT_LENGTH_CAP = 24
const MIN_LENGTH_CAP = 8
const MAX_LENGTH_CAP = 80

/**
 * One derivation, watched from two sides at once. Every move is listed as
 * a rule on the string and as a rule on the number, and they're the same
 * move.
 */
export function MiuNumbersSandbox() {
  const [tree, setTree] = useState<DerivationTree>(() => startDerivation())
  const [currentId, setCurrentId] = useState(0)
  const [lengthCap, setLengthCap] = useState(DEFAULT_LENGTH_CAP)

  const current = tree.nodes[currentId] ?? rootOf(tree)
  const path = pathTo(current)
  const number = toNumber(current.string)

  // The two lists come out in the same order, so the nth move on the
  // string and the nth move on the number are one move.
  const onString = applicationsOf(current.string)
  const onNumber = arithmeticApplicationsOf(number)
  const moves = onString.map((typographical, index) => ({ typographical, arithmetical: onNumber[index] }))
  const allowed = moves.filter((move) => move.typographical.result.length <= lengthCap)
  const hidden = moves.length - allowed.length

  function make(move: RuleApplication) {
    const grown = grow(tree, current, move)
    setTree(grown.tree)
    setCurrentId(grown.node.id)
  }

  return (
    <div className="space-y-6 text-stone-900">
      <section
        aria-labelledby="miu-numbers-current"
        className="rounded-lg border border-stone-300 bg-white p-5"
      >
        <div className="flex items-baseline justify-between gap-4">
          <h2
            id="miu-numbers-current"
            className="text-sm font-semibold tracking-wide text-stone-500 uppercase"
          >
            One derivation, two views
          </h2>
          <button
            type="button"
            onClick={() => {
              setTree(startDerivation())
              setCurrentId(0)
            }}
            disabled={tree.nodes.length === 1}
            className="text-sm text-sky-800 underline disabled:text-stone-400 disabled:no-underline"
          >
            Start over
          </button>
        </div>

        <div aria-live="polite" className="mt-4 overflow-x-auto">
          <StringOverNumber string={current.string} size="large" />
          <p className="mt-2 text-xs text-stone-600">
            The string is on top. Underneath is the number you get by writing 3 for M, 1 for I, and 0
            for U. Dividing that number by 3 leaves a remainder of {(number % 3n).toString()}.
          </p>
        </div>

        <h3 className="mt-5 text-sm font-semibold">Moves from here</h3>
        {allowed.length === 0 ? (
          <p className="mt-2 text-sm text-stone-600">
            {hidden > 0
              ? 'Every move from here would make a string longer than the limit below.'
              : 'No rule applies here. Click an earlier step to go back to it.'}
          </p>
        ) : (
          <ul className="mt-2 space-y-2">
            {allowed.map(({ typographical, arithmetical }, index) => (
              <li key={index}>
                <button
                  type="button"
                  onClick={() => make(typographical)}
                  className="grid w-full gap-x-4 gap-y-1 rounded border border-stone-200 px-3 py-2 text-left text-sm hover:bg-stone-100 sm:grid-cols-2"
                >
                  <span className="min-w-0">
                    <span className="block text-xs text-stone-500">
                      Rule {typographical.rule} on the string: {describeMove(typographical)}
                    </span>
                    <span className="block font-mono tracking-widest break-all">
                      {typographical.result}
                    </span>
                  </span>
                  {arithmetical && (
                    <span className="min-w-0">
                      <span className="block text-xs text-stone-500">
                        Rule {arithmetical.rule} on the number: {arithmetical.before} becomes
                      </span>
                      <span className="block font-mono break-all text-sky-800">
                        {arithmetical.after} = {arithmetical.result.toString()}
                      </span>
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}
        {allowed.length > 0 && hidden > 0 && (
          <p className="mt-2 text-xs text-stone-600">
            {hidden === 1 ? 'One more move is' : `${hidden} more moves are`} hidden because the result
            would be longer than the limit.
          </p>
        )}

        <h3 className="mt-5 text-sm font-semibold">How you got here</h3>
        <ol className="mt-2 space-y-1">
          {path.map((node, index) => (
            <li key={node.id}>
              <button
                type="button"
                onClick={() => setCurrentId(node.id)}
                aria-current={node === current ? 'step' : undefined}
                className="grid w-full grid-cols-[1.5rem_1fr_1fr] gap-x-2 rounded px-2 py-1 text-left text-sm hover:bg-stone-100 aria-[current=step]:bg-amber-100"
              >
                <span className="text-stone-400">{index + 1}.</span>
                <span className="min-w-0 font-mono tracking-widest break-all">{node.string}</span>
                <span className="min-w-0 font-mono tracking-widest break-all text-sky-800">
                  {toNumber(node.string).toString()}
                </span>
                <span />
                <span className="col-span-2 text-xs text-stone-500">
                  {node.step ? `Rule ${node.step.rule}` : 'The axiom'}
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

      <section aria-labelledby="miu-numbers-rules" className="rounded-lg border border-stone-300 bg-white p-5">
        <h2
          id="miu-numbers-rules"
          className="text-sm font-semibold tracking-wide text-stone-500 uppercase"
        >
          The rules, both ways
        </h2>
        <dl className="mt-3 space-y-3 text-sm">
          {RULES.map((rule, index) => {
            const arithmetical = ARITHMETIC_RULES[index]
            return (
              <div key={rule.rule}>
                <dt className="font-semibold">Rule {rule.rule}</dt>
                <dd className="mt-0.5 grid gap-x-4 gap-y-1 sm:grid-cols-2">
                  <span>
                    <span className="block font-mono tracking-wider">{rule.pattern}</span>
                    <span className="block text-xs text-stone-600">{rule.summary}</span>
                  </span>
                  {arithmetical && (
                    <span>
                      <span className="block font-mono text-sky-800">{arithmetical.pattern}</span>
                      <span className="block text-xs text-stone-600">
                        {arithmetical.summary}
                        {arithmetical.condition && ` (Here ${arithmetical.condition}.)`}
                      </span>
                    </span>
                  )}
                </dd>
              </div>
            )
          })}
        </dl>
      </section>

      <ProducibleChecker />
    </div>
  )
}

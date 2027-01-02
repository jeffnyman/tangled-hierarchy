import { useState } from 'react'
import {
  addLine,
  applicableMoves,
  formString,
  P_AXIOMS,
  P_RULES,
  type Move,
  type Proof,
  type RuleNumber,
} from '../../../systems/c-p/p'
import { justification, PProofView } from './PProofView'

const MAX_RUN = 12
const MAX_LINES = 60
const DEFAULT_LENGTH_CAP = 30
const MIN_LENGTH_CAP = 10
const MAX_LENGTH_CAP = 80

const RULE_NUMBERS: readonly RuleNumber[] = [1, 2, 3, 4]

interface PProofBuilderProps {
  readonly showMeaning: boolean
}

/**
 * A derivation in the P-system, built a line at a time. Axioms are yours
 * for the asking. Everything else has to come from a rule, applied to lines
 * you already have.
 */
export function PProofBuilder({ showMeaning }: PProofBuilderProps) {
  const [proof, setProof] = useState<Proof>([])
  const [x, setX] = useState(1)
  const [y, setY] = useState(1)
  const [lengthCap, setLengthCap] = useState(DEFAULT_LENGTH_CAP)
  const [complaint, setComplaint] = useState<string | null>(null)

  const full = proof.length >= MAX_LINES
  const everyMove = applicableMoves(proof)
  const moves = everyMove.filter((option) => option.result.length <= lengthCap)
  const hidden = everyMove.length - moves.length
  const axiom = formString({ kind: 'dnd', x: x + y, y: x })

  function play(move: Move) {
    const next = addLine(proof, move)
    if (next.ok) {
      setProof(next.value)
      setComplaint(null)
    } else {
      setComplaint(next.error.message)
    }
  }

  function change(next: Proof) {
    setProof(next)
    setComplaint(null)
  }

  return (
    <section aria-labelledby="p-builder" className="rounded-lg border border-stone-300 bg-white p-5">
      <h2 id="p-builder" className="text-sm font-semibold tracking-wide text-stone-500 uppercase">
        Build a derivation
      </h2>

      <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-sm">
        {P_AXIOMS.map((schema, index) => (
          <Entry key={schema.pattern} label={index === 0 ? 'Axioms' : ''} {...schema} />
        ))}
        {RULE_NUMBERS.map((rule) => (
          <Entry key={rule} label={`Rule ${rule}`} {...P_RULES[rule]} />
        ))}
      </dl>

      <h3 className="mt-5 text-sm font-semibold">Your lines so far</h3>
      <div aria-live="polite" className="mt-2">
        {proof.length === 0 ? (
          <p className="text-sm text-stone-600">
            Nothing yet. Every derivation has to start from an axiom, so add one below.
          </p>
        ) : (
          <div className="max-h-72 overflow-y-auto rounded bg-stone-50 px-3 py-2">
            <PProofView proof={proof} showMeaning={showMeaning} />
          </div>
        )}
      </div>

      <div className="mt-3 flex flex-wrap gap-2 text-sm">
        <button
          type="button"
          onClick={() => change(proof.slice(0, -1))}
          disabled={proof.length === 0}
          className="rounded border border-stone-300 px-3 py-1.5 hover:bg-stone-100 disabled:opacity-40 disabled:hover:bg-transparent"
        >
          Remove the last line
        </button>
        <button
          type="button"
          onClick={() => change([])}
          disabled={proof.length === 0}
          className="rounded border border-stone-300 px-3 py-1.5 hover:bg-stone-100 disabled:opacity-40 disabled:hover:bg-transparent"
        >
          Start over
        </button>
      </div>

      {full && (
        <p className="mt-3 text-xs text-stone-600">
          That's {MAX_LINES} lines, which is as long as a derivation gets in this box. Remove a line
          or start over to keep going.
        </p>
      )}

      <h3 className="mt-5 text-sm font-semibold">Add an axiom</h3>
      <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
        <RunInput label="x" value={x} onChange={setX} />
        <RunInput label="y" value={y} onChange={setY} />
        <button
          type="button"
          onClick={() => play({ kind: 'dnd-axiom', x, y })}
          disabled={full}
          className="rounded bg-stone-800 px-3 py-1.5 font-semibold text-white hover:bg-stone-700 disabled:opacity-40 disabled:hover:bg-stone-800"
        >
          Add <span className="font-mono tracking-wider">{axiom}</span>
        </button>
        <button
          type="button"
          onClick={() => play({ kind: 'prime-axiom' })}
          disabled={full}
          className="rounded border border-stone-300 px-3 py-1.5 hover:bg-stone-100 disabled:opacity-40 disabled:hover:bg-transparent"
        >
          Add <span className="font-mono tracking-wider">P--</span>
        </button>
      </div>
      <p className="mt-1 text-xs text-stone-600">
        x and y are how many hyphens each run has. There are infinitely many axioms, but these boxes
        stop at {MAX_RUN}.
      </p>
      {complaint && (
        <p role="alert" className="mt-2 text-sm text-red-800">
          {complaint}
        </p>
      )}

      <h3 className="mt-5 text-sm font-semibold">Apply a rule</h3>
      {moves.length === 0 ? (
        <p className="mt-2 text-sm text-stone-600">
          {proof.length === 0
            ? 'Rules work on lines you already have, and you have none.'
            : hidden > 0
              ? 'Every rule that applies would make a string longer than the limit below.'
              : 'No rule makes anything new out of the lines you have. Add another axiom.'}
        </p>
      ) : (
        <ul className="mt-2 space-y-1">
          {moves.map(({ move, result }) => (
            <li key={result}>
              <button
                type="button"
                onClick={() => play(move)}
                disabled={full}
                className="grid w-full grid-cols-[auto_1fr] items-baseline gap-x-3 rounded border border-stone-200 px-3 py-1.5 text-left text-sm hover:bg-stone-100 disabled:opacity-40 disabled:hover:bg-transparent"
              >
                <span className="text-xs whitespace-nowrap text-stone-500">{justification(move)}</span>
                <span className="min-w-0 font-mono tracking-widest break-all">{result}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {moves.length > 0 && hidden > 0 && (
        <p className="mt-2 text-xs text-stone-600">
          {hidden === 1 ? 'One more move is' : `${hidden} more moves are`} hidden because the result
          would be longer than the limit.
        </p>
      )}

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

interface EntryProps {
  readonly label: string
  readonly pattern: string
  readonly summary: string
}

function Entry({ label, pattern, summary }: EntryProps) {
  return (
    <>
      <dt className="text-stone-500">{label}</dt>
      <dd>
        <span className="font-mono tracking-wider">{pattern}</span>
        <span className="block text-xs text-stone-600">{summary}</span>
      </dd>
    </>
  )
}

interface RunInputProps {
  readonly label: string
  readonly value: number
  readonly onChange: (value: number) => void
}

function RunInput({ label, value, onChange }: RunInputProps) {
  return (
    <label className="flex items-center gap-1.5">
      <span className="font-mono">{label}</span>
      <input
        type="number"
        min={1}
        max={MAX_RUN}
        value={value}
        onChange={(event) => {
          const typed = event.target.valueAsNumber
          if (Number.isFinite(typed)) onChange(Math.min(MAX_RUN, Math.max(1, Math.round(typed))))
        }}
        className="w-14 rounded border border-stone-300 px-2 py-1 font-mono"
      />
    </label>
  )
}

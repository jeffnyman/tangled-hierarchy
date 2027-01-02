import { useState } from 'react'
import {
  canCarryOver,
  EMPTY_PROOF,
  EXAMPLES,
  isUsable,
  normalizeInput,
  optionsFor,
  parseFormula,
  play,
  RULE_NAMES,
  RULES,
  type Move,
  type Proof,
} from '../../../systems/prop-calc'
import { FormulaInput } from '../../shared/FormulaInput'
import { describeOption, SHORTHAND_HINT, TOOLBAR } from './describe'
import { ProofView } from './ProofView'

const MAX_LINES = 60
const MAX_DEPTH = 5
const LONGEST_LINE = 60

interface ProofBuilderProps {
  readonly showWords: boolean
}

/**
 * A derivation, built a move at a time. There are no axioms here, so the
 * only way to get started is to push into a fantasy.
 */
export function ProofBuilder({ showWords }: ProofBuilderProps) {
  // Every derivation so far, oldest first, so that undoing is just stepping back.
  const [history, setHistory] = useState<readonly Proof[]>([EMPTY_PROOF])
  const [selected, setSelected] = useState<number | null>(null)
  const [premise, setPremise] = useState('P')
  const [complaint, setComplaint] = useState<string | null>(null)

  const proof = history.at(-1) ?? EMPTY_PROOF
  const full = proof.lines.length >= MAX_LINES
  const depth = proof.scope.length
  const parsedPremise = parseFormula(premise)

  function make(move: Move) {
    const next = play(proof, move)
    if (!next.ok) {
      setComplaint(next.error.message)
      return
    }
    setHistory([...history, next.value])
    setSelected(next.value.lines.length - 1)
    setComplaint(null)
  }

  function load(id: string) {
    const example = EXAMPLES.find((candidate) => candidate.id === id)
    if (!example) return

    const steps: Proof[] = [EMPTY_PROOF]
    for (const move of example.moves) {
      const next = play(steps.at(-1) ?? EMPTY_PROOF, move)
      if (!next.ok) break
      steps.push(next.value)
    }

    setHistory(steps)
    setSelected(null)
    setComplaint(null)
  }

  function rewind(to: readonly Proof[]) {
    setHistory(to)
    setSelected(null)
    setComplaint(null)
  }

  const popped = depth > 0 ? play(proof, { kind: 'pop' }) : null
  const poppedText = popped?.ok ? popped.value.lines.at(-1)?.text : undefined

  return (
    <section
      aria-labelledby="prop-calc-builder"
      className="rounded-lg border border-stone-300 bg-white p-5"
    >
      <h2
        id="prop-calc-builder"
        className="text-sm font-semibold tracking-wide text-stone-500 uppercase"
      >
        Build a derivation
      </h2>

      <details className="mt-3 text-sm">
        <summary className="cursor-pointer font-semibold">The rules</summary>
        <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5">
          {RULES.map(({ rule, statement }) => (
            <div key={rule} className="contents">
              <dt className="text-stone-500">{RULE_NAMES[rule]}</dt>
              <dd>{statement}</dd>
            </div>
          ))}
        </dl>
      </details>

      <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
        <span className="text-stone-600">Load a finished derivation of:</span>
        {EXAMPLES.map((example) => (
          <button
            key={example.id}
            type="button"
            onClick={() => load(example.id)}
            title={example.point}
            className="rounded border border-stone-300 px-2 py-0.5 font-mono tracking-wider hover:bg-stone-100"
          >
            {example.goal}
          </button>
        ))}
      </div>

      <h3 className="mt-5 text-sm font-semibold">Your derivation</h3>
      <div aria-live="polite" className="mt-2">
        {proof.lines.length === 0 ? (
          <p className="text-sm text-stone-600">
            Nothing yet. This system has no axioms, so there's nothing to apply a rule to. The only
            way in is to push into a fantasy.
          </p>
        ) : (
          <div className="max-h-96 overflow-y-auto rounded bg-stone-50 px-2 py-2">
            <ProofView
              proof={proof}
              showWords={showWords}
              selected={selected}
              onSelect={setSelected}
              dimUnreachable
            />
          </div>
        )}
        <p className="mt-2 text-xs text-stone-600">
          {depth === 0
            ? proof.lines.length === 0
              ? ''
              : "You're out in reality. Anything you derive here is a theorem."
            : `You're ${depth === 1 ? 'one fantasy' : `${depth} fantasies`} deep. Nothing in here is a theorem until you pop all the way out.`}
        </p>
      </div>

      <div className="mt-3 flex flex-wrap gap-2 text-sm">
        <button
          type="button"
          onClick={() => rewind(history.slice(0, -1))}
          disabled={history.length <= 1}
          className="rounded border border-stone-300 px-3 py-1.5 hover:bg-stone-100 disabled:opacity-40 disabled:hover:bg-transparent"
        >
          Undo the last move
        </button>
        <button
          type="button"
          onClick={() => rewind([EMPTY_PROOF])}
          disabled={history.length <= 1}
          className="rounded border border-stone-300 px-3 py-1.5 hover:bg-stone-100 disabled:opacity-40 disabled:hover:bg-transparent"
        >
          Start over
        </button>
      </div>

      {full && (
        <p className="mt-3 text-xs text-stone-600">
          That's {MAX_LINES} lines, which is as long as a derivation gets in this box. Undo a move
          or start over to keep going.
        </p>
      )}
      {complaint && (
        <p role="alert" className="mt-3 text-sm text-red-800">
          {complaint}
        </p>
      )}

      <h3 className="mt-5 text-sm font-semibold">Fantasies</h3>
      <div className="mt-2">
        <FormulaInput
          label="Premise for a new fantasy"
          value={premise}
          onChange={setPremise}
          normalize={normalizeInput}
          symbols={TOOLBAR}
          hint={SHORTHAND_HINT}
          maxLength={LONGEST_LINE}
        />
        {!parsedPremise.ok && (
          <p className="mt-1.5 text-sm text-red-800">
            <strong>Not well-formed.</strong> {parsedPremise.error.message}
          </p>
        )}
        {depth >= MAX_DEPTH && (
          <p className="mt-1.5 text-xs text-stone-600">
            You're {MAX_DEPTH} fantasies deep, and that's as deep as this box goes.
          </p>
        )}
      </div>
      <div className="mt-2 flex flex-wrap gap-2 text-sm">
        <button
          type="button"
          onClick={() => parsedPremise.ok && make({ kind: 'push', premise: parsedPremise.value })}
          disabled={!parsedPremise.ok || full || depth >= MAX_DEPTH}
          className="rounded bg-stone-800 px-3 py-1.5 font-semibold text-white hover:bg-stone-700 disabled:opacity-40 disabled:hover:bg-stone-800"
        >
          Push into a fantasy
        </button>
        <button
          type="button"
          onClick={() => make({ kind: 'pop' })}
          disabled={depth === 0 || full}
          className="rounded border border-stone-300 px-3 py-1.5 hover:bg-stone-100 disabled:opacity-40 disabled:hover:bg-transparent"
        >
          Pop out
          {poppedText && (
            <>
              {' '}
              with <span className="font-mono tracking-wider">{poppedText}</span>
            </>
          )}
        </button>
      </div>

      <h3 className="mt-5 text-sm font-semibold">Apply a rule</h3>
      <LineOptions proof={proof} selected={selected} disabled={full} onMove={make} />
    </section>
  )
}

interface LineOptionsProps {
  readonly proof: Proof
  readonly selected: number | null
  readonly disabled: boolean
  readonly onMove: (move: Move) => void
}

function LineOptions({ proof, selected, disabled, onMove }: LineOptionsProps) {
  const line = selected === null ? undefined : proof.lines[selected]

  if (selected === null || !line) {
    return (
      <p className="mt-2 text-sm text-stone-600">
        {proof.lines.length === 0
          ? 'Rules work on lines you already have, and you have none.'
          : 'Click a line of your derivation to see what you can do with it.'}
      </p>
    )
  }

  const usable = isUsable(proof, selected)

  if (!usable && !canCarryOver(proof, selected)) {
    return (
      <p className="mt-2 text-sm text-stone-600">
        Line {selected + 1} is inside a fantasy you've already popped out of, so it's out of reach.
        What happens in a fantasy stays there.
      </p>
    )
  }

  const every = optionsFor(proof, selected)
  const options = every.filter((option) => option.result.length <= LONGEST_LINE)
  const hidden = every.length - options.length

  const partners = usable
    ? proof.lines.flatMap((other, index) => {
        if (!isUsable(proof, index)) return []
        const pairs = [{ left: selected, right: index, result: `<${line.text}∧${other.text}>` }]
        if (index !== selected) {
          pairs.push({ left: index, right: selected, result: `<${other.text}∧${line.text}>` })
        }
        return pairs.filter((pair) => pair.result.length <= LONGEST_LINE)
      })
    : []

  const buttonClass =
    'grid w-full grid-cols-[auto_1fr] items-baseline gap-x-3 rounded border border-stone-200 px-3 py-1.5 text-left text-sm hover:bg-stone-100 disabled:opacity-40 disabled:hover:bg-transparent'

  return (
    <div className="mt-2">
      <p className="text-sm text-stone-700">
        With line {selected + 1}, <span className="font-mono tracking-wider">{line.text}</span>
        {usable ? ', you can get:' : ", which is outside the fantasy you're in:"}
      </p>

      <ul className="mt-2 max-h-80 space-y-1 overflow-y-auto">
        {options.map((option) => (
          <li key={`${describeOption(option)} ${option.result}`}>
            <button type="button" onClick={() => onMove(option.move)} disabled={disabled} className={buttonClass}>
              <span className="text-xs whitespace-nowrap text-stone-500">
                {option.move.kind === 'detachment'
                  ? `Detachment, with line ${(option.move.premise === selected ? option.move.implication : option.move.premise) + 1}`
                  : describeOption(option)}
              </span>
              <span className="min-w-0 font-mono tracking-wider break-all">{option.result}</span>
            </button>
          </li>
        ))}
        {partners.map((pair) => (
          <li key={`joining ${pair.left} ${pair.right}`}>
            <button
              type="button"
              onClick={() => onMove({ kind: 'joining', left: pair.left, right: pair.right })}
              disabled={disabled}
              className={buttonClass}
            >
              <span className="text-xs whitespace-nowrap text-stone-500">
                Joining, with line {(pair.left === selected ? pair.right : pair.left) + 1}
              </span>
              <span className="min-w-0 font-mono tracking-wider break-all">{pair.result}</span>
            </button>
          </li>
        ))}
      </ul>

      {hidden > 0 && (
        <p className="mt-2 text-xs text-stone-600">
          {hidden === 1 ? 'One more result is' : `${hidden} more results are`} hidden because{' '}
          {hidden === 1 ? 'it' : 'they'} would run past {LONGEST_LINE} symbols.
        </p>
      )}
    </div>
  )
}

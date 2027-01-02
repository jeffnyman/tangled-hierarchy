import { useState } from 'react'
import {
  AXIOMS,
  canCarryOver,
  EMPTY_PROOF,
  EXAMPLES,
  format,
  isUsable,
  normalizeInput,
  occurrencesIn,
  optionsFor,
  parseFormula,
  parseTerm,
  play,
  RULE_NAMES,
  RULES,
  unusedVariables,
  type AxiomNumber,
  type Line,
  type Move,
  type Proof,
} from '../../../systems/tnt'
import { FormulaInput } from '../../shared/FormulaInput'
import { describeOption, SHORTHAND_HINT, TERM_HINT, TERM_TOOLBAR, TOOLBAR } from './describe'
import { ProofView } from './ProofView'

const MAX_LINES = 80
const MAX_DEPTH = 5
const LONGEST_LINE = 90

const plain =
  'rounded border border-stone-300 px-3 py-1.5 hover:bg-stone-100 disabled:opacity-40 disabled:hover:bg-transparent'
const strong =
  'rounded bg-stone-800 px-3 py-1.5 font-semibold text-white hover:bg-stone-700 disabled:opacity-40 disabled:hover:bg-stone-800'
const choice =
  'grid w-full grid-cols-[auto_1fr] items-baseline gap-x-3 rounded border border-stone-200 px-3 py-1.5 text-left text-sm hover:bg-stone-100 disabled:opacity-40 disabled:hover:bg-transparent'

interface ProofBuilderProps {
  readonly showWords: boolean
}

/** A derivation in TNT, built a move at a time. */
export function ProofBuilder({ showWords }: ProofBuilderProps) {
  // Every derivation so far, oldest first, so that undoing is just stepping back.
  const [history, setHistory] = useState<readonly Proof[]>([EMPTY_PROOF])
  const [selected, setSelected] = useState<number | null>(null)
  const [premise, setPremise] = useState('a=0')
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
  const selectedLine = selected === null ? undefined : proof.lines[selected]

  return (
    <section aria-labelledby="tnt-builder" className="rounded-lg border border-stone-300 bg-white p-5">
      <h2 id="tnt-builder" className="text-sm font-semibold tracking-wide text-stone-500 uppercase">
        Build a derivation
      </h2>

      <details className="mt-3 text-sm">
        <summary className="cursor-pointer font-semibold">The rules</summary>
        <p className="mt-2 text-stone-700">
          Every rule of the Propositional Calculus still works here. These are the ones TNT adds.
        </p>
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
            Nothing yet. Start by writing down an axiom, or by pushing into a fantasy.
          </p>
        ) : (
          <div className="max-h-[28rem] overflow-y-auto rounded bg-stone-50 px-2 py-2">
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
        <button type="button" onClick={() => rewind(history.slice(0, -1))} disabled={history.length <= 1} className={plain}>
          Undo the last move
        </button>
        <button type="button" onClick={() => rewind([EMPTY_PROOF])} disabled={history.length <= 1} className={plain}>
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

      <h3 className="mt-5 text-sm font-semibold">Axioms</h3>
      <ul className="mt-2 grid gap-1 sm:grid-cols-2">
        {AXIOMS.map((axiom, index) => (
          <li key={index}>
            <button
              type="button"
              onClick={() => make({ kind: 'axiom', axiom: (index + 1) as AxiomNumber })}
              disabled={full}
              className={choice}
            >
              <span className="text-xs whitespace-nowrap text-stone-500">Axiom {index + 1}</span>
              <span className="min-w-0 font-mono tracking-wider break-all">{format(axiom)}</span>
            </button>
          </li>
        ))}
      </ul>

      <h3 className="mt-5 text-sm font-semibold">Apply a rule</h3>
      <LineOptions proof={proof} selected={selected} disabled={full} onMove={make} />
      {selected !== null && selectedLine && isUsable(proof, selected) && (
        <>
          {selectedLine.formula.kind === 'forall' && (
            <Specifier key={`specify ${selected}`} line={selectedLine} index={selected} proof={proof} disabled={full} onMove={make} />
          )}
          <ExistenceChooser key={`exist ${selected}`} line={selectedLine} index={selected} proof={proof} disabled={full} onMove={make} />
        </>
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
          className={strong}
        >
          Push into a fantasy
        </button>
        <button type="button" onClick={() => make({ kind: 'pop' })} disabled={depth === 0 || full} className={plain}>
          Pop out
          {poppedText && poppedText.length <= LONGEST_LINE && (
            <>
              {' '}
              with <span className="font-mono tracking-wider">{poppedText}</span>
            </>
          )}
        </button>
      </div>
    </section>
  )
}

interface LineToolProps {
  readonly proof: Proof
  readonly line: Line
  readonly index: number
  readonly disabled: boolean
  readonly onMove: (move: Move) => void
}

interface LineOptionsProps {
  readonly proof: Proof
  readonly selected: number | null
  readonly disabled: boolean
  readonly onMove: (move: Move) => void
}

/** Everything that can be done with the selected line without choosing anything more. */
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

  return (
    <div className="mt-2">
      <p className="text-sm text-stone-700">
        With line {selected + 1}, <span className="font-mono tracking-wider break-all">{line.text}</span>
        {usable ? ', you can get:' : ", which is outside the fantasy you're in:"}
      </p>

      <ul className="mt-2 max-h-80 space-y-1 overflow-y-auto">
        {options.map((option) => (
          <li key={`${describeOption(option, selected)} ${option.result}`}>
            <button type="button" onClick={() => onMove(option.move)} disabled={disabled} className={choice}>
              <span className="text-xs text-stone-500">{describeOption(option, selected)}</span>
              <span className="min-w-0 font-mono tracking-wider break-all">{option.result}</span>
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

/** Specification with a term of the reader's choosing. */
function Specifier({ proof, line, index, disabled, onMove }: LineToolProps) {
  const [text, setText] = useState('0')
  const name = line.formula.kind === 'forall' ? line.formula.variable : ''
  const term = parseTerm(text)
  const move: Move | null = term.ok ? { kind: 'specification', line: index, term: term.value } : null
  const preview = move ? play(proof, move) : null
  const result = preview?.ok ? preview.value.lines.at(-1)?.text : undefined

  return (
    <div className="mt-4 rounded border border-stone-200 px-3 py-3">
      <h4 className="text-sm font-semibold">Specification, with a term of your own</h4>
      <div className="mt-2">
        <FormulaInput
          label={`Term to put in for ${name}`}
          value={text}
          onChange={setText}
          normalize={normalizeInput}
          symbols={TERM_TOOLBAR}
          hint={TERM_HINT}
          maxLength={40}
        />
      </div>
      <div aria-live="polite" className="mt-2 text-sm">
        {!term.ok && (
          <p className="text-red-800">
            <strong>Not a term.</strong> {term.error.message}
          </p>
        )}
        {preview && !preview.ok && <p className="text-red-800">{preview.error.message}</p>}
      </div>
      <button
        type="button"
        onClick={() => move && onMove(move)}
        disabled={disabled || result === undefined || result.length > LONGEST_LINE}
        className={`mt-2 text-sm ${plain}`}
      >
        Specify
        {result !== undefined && (
          <>
            {' '}
            to get <span className="font-mono tracking-wider break-all">{result}</span>
          </>
        )}
      </button>
    </div>
  )
}

const ORDINALS = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth']

/** The rule of existence: pick a term, pick which of its appearances to replace, pick a variable. */
function ExistenceChooser({ proof, line, index, disabled, onMove }: LineToolProps) {
  const every = occurrencesIn(line.formula)
  const terms = [...new Set(every.map((occurrence) => occurrence.text))]
  const spare = unusedVariables(line.formula)

  const [term, setTerm] = useState(terms[0] ?? '')
  const [skipped, setSkipped] = useState<readonly number[]>([])
  const [name, setName] = useState(spare[0] ?? 'a')

  const appearances = every.filter((occurrence) => occurrence.text === term)
  const chosen = appearances.filter((occurrence) => !skipped.includes(occurrence.index))
  const move: Move = {
    kind: 'existence',
    line: index,
    occurrences: chosen.map((occurrence) => occurrence.index),
    variable: name,
  }
  const preview = chosen.length > 0 ? play(proof, move) : null
  const result = preview?.ok ? preview.value.lines.at(-1)?.text : undefined

  return (
    <details className="mt-3 rounded border border-stone-200 px-3 py-3 text-sm">
      <summary className="cursor-pointer font-semibold">Existence</summary>
      <p className="mt-2 text-stone-700">
        Replace a term with a new variable, and say that something of the kind exists.
      </p>

      <div className="mt-2 flex flex-wrap items-end gap-3">
        <label>
          <span className="block text-xs text-stone-600">Term to replace</span>
          <select
            value={term}
            onChange={(event) => {
              setTerm(event.target.value)
              setSkipped([])
            }}
            className="mt-1 max-w-56 rounded border border-stone-300 px-2 py-1.5 font-mono"
          >
            {terms.map((text) => (
              <option key={text} value={text}>
                {text}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="block text-xs text-stone-600">New variable</span>
          <select
            value={name}
            onChange={(event) => setName(event.target.value)}
            className="mt-1 rounded border border-stone-300 px-2 py-1.5 font-mono"
          >
            {spare.map((each) => (
              <option key={each} value={each}>
                {each}
              </option>
            ))}
          </select>
        </label>
      </div>

      {appearances.length > 1 && (
        <fieldset className="mt-2">
          <legend className="text-xs text-stone-600">
            <span className="font-mono">{term}</span> appears {appearances.length} times. Replace:
          </legend>
          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
            {appearances.map((occurrence, position) => (
              <label key={occurrence.index} className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={!skipped.includes(occurrence.index)}
                  onChange={(event) =>
                    setSkipped(
                      event.target.checked
                        ? skipped.filter((each) => each !== occurrence.index)
                        : [...skipped, occurrence.index],
                    )
                  }
                />
                the {ORDINALS[position] ?? `${position + 1}th`}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <div aria-live="polite" className="mt-2">
        {chosen.length === 0 && <p className="text-stone-600">Pick at least one appearance to replace.</p>}
        {preview && !preview.ok && <p className="text-red-800">{preview.error.message}</p>}
      </div>
      <button
        type="button"
        onClick={() => onMove(move)}
        disabled={disabled || result === undefined || result.length > LONGEST_LINE}
        className={`mt-2 ${plain}`}
      >
        Apply
        {result !== undefined && (
          <>
            {' '}
            to get <span className="font-mono tracking-wider break-all">{result}</span>
          </>
        )}
      </button>
    </details>
  )
}

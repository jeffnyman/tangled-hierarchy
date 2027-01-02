import { useState } from 'react'
import {
  freeVariables,
  isClosed,
  normalizeInput,
  numeralValue,
  quantifiedVariables,
  read,
  readAloud,
  SAMPLE_STRINGS,
  variablesOfTerm,
} from '../../../systems/tnt'
import { FormulaInput } from '../../shared/FormulaInput'
import { SHORTHAND_HINT, TOOLBAR } from './describe'

const names = (variables: readonly string[]) => (variables.length === 0 ? 'none' : variables.join(', '))

/**
 * Says what a string of TNT symbols is: a well-formed formula, a term, or
 * neither. It says nothing about whether the string is a theorem. Nothing
 * on this page can, in general, and that's the point of the system.
 */
export function FormulaReader() {
  const [input, setInput] = useState(SAMPLE_STRINGS[0]?.text ?? '')
  const reading = read(input)
  const sample = SAMPLE_STRINGS.find((candidate) => candidate.text === input)

  return (
    <section aria-labelledby="tnt-reader" className="rounded-lg border border-stone-300 bg-white p-5">
      <h2 id="tnt-reader" className="text-sm font-semibold tracking-wide text-stone-500 uppercase">
        Is it well-formed?
      </h2>

      <div className="mt-3">
        <FormulaInput
          label="Type any string"
          value={input}
          onChange={setInput}
          normalize={normalizeInput}
          symbols={TOOLBAR}
          hint={SHORTHAND_HINT}
        />
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
        <span className="text-stone-600">Or try one of these:</span>
        {SAMPLE_STRINGS.map(({ text }) => (
          <button
            key={text}
            type="button"
            onClick={() => setInput(text)}
            className="rounded border border-stone-300 px-2 py-0.5 font-mono tracking-wider hover:bg-stone-100"
          >
            {text}
          </button>
        ))}
      </div>

      <div aria-live="polite" className="mt-4 text-sm leading-relaxed">
        {reading.kind === 'neither' && (
          <p className="text-red-800">
            <strong>Not well-formed.</strong> {reading.error.message}
          </p>
        )}

        {reading.kind === 'term' && (
          <>
            <p>
              <strong>A term, and not a formula.</strong> It names a number. It doesn't say anything
              that could be true or false.
            </p>
            <p className="mt-1 text-stone-700">
              {numeralValue(reading.term) !== null
                ? `It's a numeral: the system's way of writing ${numeralValue(reading.term)}.`
                : variablesOfTerm(reading.term).length === 0
                  ? 'It has no variables, so it names one particular number.'
                  : `Which number depends on ${names(variablesOfTerm(reading.term))}.`}
            </p>
          </>
        )}

        {reading.kind === 'formula' && (
          <>
            <p>
              <strong className="text-emerald-800">Well-formed.</strong> It reads: “
              {readAloud(reading.formula)}.”
            </p>
            <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
              <dt className="text-stone-500">Free variables</dt>
              <dd className="font-mono">{names(freeVariables(reading.formula))}</dd>
              <dt className="text-stone-500">Quantified variables</dt>
              <dd className="font-mono">{names(quantifiedVariables(reading.formula))}</dd>
            </dl>
            <p className="mt-2 text-stone-700">
              {isClosed(reading.formula)
                ? "It's closed: no free variables. So it makes a definite claim, which is either true or false."
                : "It's open. With a variable left free, it isn't true or false. It's a property, waiting for a number."}
            </p>
            <p className="mt-2 text-xs text-stone-600">
              Whether it's a theorem is another matter, and there's no box on this page that can
              tell you.
            </p>
          </>
        )}

        {sample && <p className="mt-2 text-xs text-stone-600">{sample.note}</p>}
      </div>
    </section>
  )
}

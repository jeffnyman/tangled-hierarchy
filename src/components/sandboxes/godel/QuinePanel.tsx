import { useState } from 'react'
import { arithmoquine, format, normalizeInput, NUMERAL_PLACEHOLDER, parseFormula } from '../../../systems/tnt'
import { FormulaInput } from '../../shared/FormulaInput'
import { AUSTERE_HINT, AUSTERE_TOOLBAR, inThrees, withCommas } from './shared'

const SAMPLES = ['a=S0', '~a=0', '∃a′:(a′+a′)=a', '~∃a′:(a′·a′)=a']

interface QuineViewProps {
  readonly template: string
  readonly number: bigint
}

/** An arithmoquined formula, with a stand-in wherever the enormous numeral goes. */
export function QuineView({ template, number }: QuineViewProps) {
  const pieces = template.split(NUMERAL_PLACEHOLDER)

  return (
    <span className="font-mono tracking-wider break-all">
      {pieces.map((piece, index) => (
        <span key={index}>
          {index > 0 && (
            <span className="rounded bg-amber-100 px-1 font-sans text-sm tracking-normal text-amber-900">
              {withCommas(number)} S's, then 0
            </span>
          )}
          {piece}
        </span>
      ))}
    </span>
  )
}

/** Feeding a formula its own Gödel number. */
export function QuinePanel() {
  const [input, setInput] = useState(SAMPLES[0] ?? '')
  const formula = parseFormula(input)
  const result = formula.ok ? arithmoquine(formula.value) : null

  return (
    <section aria-labelledby="godel-quine" className="rounded-lg border border-stone-300 bg-white p-5">
      <h2 id="godel-quine" className="text-sm font-semibold tracking-wide text-stone-500 uppercase">
        Feed a formula its own number
      </h2>

      <div className="mt-3">
        <FormulaInput
          label="A formula with a free in it"
          value={input}
          onChange={setInput}
          normalize={normalizeInput}
          symbols={AUSTERE_TOOLBAR}
          hint={AUSTERE_HINT}
          maxLength={40}
        />
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
        <span className="text-stone-600">Or try one of these:</span>
        {SAMPLES.map((sample) => (
          <button
            key={sample}
            type="button"
            onClick={() => setInput(sample)}
            className="rounded border border-stone-300 px-2 py-0.5 font-mono tracking-wider hover:bg-stone-100"
          >
            {sample}
          </button>
        ))}
      </div>

      <div aria-live="polite" className="mt-4 text-sm leading-relaxed">
        {!formula.ok && (
          <p className="text-red-800">
            <strong>Not well-formed.</strong> {formula.error.message}
          </p>
        )}
        {result && !result.ok && <p className="text-red-800">{result.error}</p>}
        {formula.ok && result?.ok && (
          <>
            <p>
              The Gödel number of <span className="font-mono tracking-wider">{format(formula.value)}</span> is
            </p>
            <p className="mt-1 font-mono break-all text-sky-800">{inThrees(result.value.number.toString())}</p>
            <p className="mt-3">Put the numeral for that number in for a, and you get:</p>
            <p className="mt-1 rounded bg-stone-50 px-3 py-2">
              <QuineView template={result.value.template} number={result.value.number} />
            </p>
            <p className="mt-3 text-stone-700">
              That's a real string of TNT. It's {withCommas(result.value.length)} symbols long, so I
              can't show it to you, but there's nothing vague about it. It's closed, so it's true or
              false. And what it makes its claim about is the number of the formula it was made
              from.
            </p>
          </>
        )}
      </div>
    </section>
  )
}

import { useState } from 'react'
import { decideNumber, toMiuString } from '../../../systems/miu'

const EXAMPLES = ['30', '31', '3110', '3111', '301', '3000', '52', '331']
const MAX_DIGITS = 60

/** Asks the MU question the way a number theorist would hear it. */
export function ProducibleChecker() {
  const [input, setInput] = useState(EXAMPLES[0] ?? '')
  const digits = input.replace(/[\s,]/g, '')
  const valid = /^\d+$/.test(digits)

  return (
    <section
      aria-labelledby="producible-checker"
      className="rounded-lg border border-stone-300 bg-white p-5"
    >
      <h2
        id="producible-checker"
        className="text-sm font-semibold tracking-wide text-stone-500 uppercase"
      >
        Is it MIU-producible?
      </h2>

      <label className="mt-3 block text-sm">
        Type any whole number
        <input
          type="text"
          inputMode="numeric"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          maxLength={MAX_DIGITS}
          className="mt-1 block w-full rounded border border-stone-300 px-3 py-2 font-mono text-lg tracking-widest"
        />
      </label>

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
        {digits.length === 0 ? (
          <p className="text-stone-600">There is nothing here yet.</p>
        ) : valid ? (
          <Answer number={BigInt(digits)} />
        ) : (
          <p className="text-red-800">
            That isn't a whole number. This box only takes the digits 0 through 9.
          </p>
        )}
      </div>
    </section>
  )
}

function Answer({ number }: { readonly number: bigint }) {
  const verdict = decideNumber(number)
  const spelled = toMiuString(number)
  const remainder = number % 3n

  return (
    <div className="space-y-3">
      {verdict.kind === 'producible' && (
        <p>
          <strong>Producible.</strong> It's a 3 followed by nothing but 1s and 0s, and dividing it by
          3 leaves a remainder of {verdict.remainder}. Every number like that can be reached from 31.
        </p>
      )}
      {verdict.kind === 'not-producible' && verdict.reason === 'multiple-of-three' && (
        <p>
          <strong>Not producible.</strong> It has the right digits, but it's a multiple of 3:{' '}
          {number.toString()} = 3 × {(number / 3n).toString()}. The rules start from 31, which isn't
          one, and none of them can turn a number that isn't a multiple of 3 into one that is.
        </p>
      )}
      {verdict.kind === 'not-producible' && verdict.reason === 'wrong-shape' && (
        <p>
          <strong>Not producible.</strong> {verdict.explanation}
        </p>
      )}

      <p className="border-t border-stone-200 pt-3 text-stone-700">
        {spelled.ok ? (
          <>
            As a string, this number is{' '}
            <span className="font-mono tracking-widest text-stone-900">{spelled.value}</span>.{' '}
            {verdict.kind === 'producible'
              ? "That's a theorem of the MIU-system. Same fact, said two ways."
              : "That's not a theorem of the MIU-system. Same fact, said two ways."}
          </>
        ) : (
          <>
            It doesn't spell an MIU string at all. {spelled.error.message} (Its remainder on division
            by 3 is {remainder.toString()}, for what that's worth, which here is nothing.)
          </>
        )}
      </p>
    </div>
  )
}

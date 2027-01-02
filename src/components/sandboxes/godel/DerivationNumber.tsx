import { useId, useState } from 'react'
import {
  decode,
  derivationStrings,
  encode,
  encodeLines,
  EXAMPLES,
  playAll,
  proofPair,
  type Example,
} from '../../../systems/tnt'
import { ProofView } from '../tnt/ProofView'
import { inThrees, withCommas } from './shared'

/** The two numbers for one of the finished derivations: the whole thing, and its last line. */
function numbersFor(example: Example): { readonly derivation: string; readonly theorem: string } {
  const proof = playAll(example.moves)
  if (!proof.ok) return { derivation: '', theorem: '' }

  const strings = derivationStrings(proof.value)
  const derivation = encodeLines(strings)
  const theorem = encode(strings.at(-1) ?? '')

  return {
    derivation: derivation.ok ? inThrees(derivation.value.digits) : '',
    theorem: theorem.ok ? inThrees(theorem.value.digits) : '',
  }
}

const FIRST = EXAMPLES[0] as Example

/**
 * A whole derivation as one number, and the test for whether a pair of
 * numbers is a derivation together with what it derives.
 */
export function DerivationNumber() {
  const [numbers, setNumbers] = useState(() => numbersFor(FIRST))
  const derivationId = useId()
  const theoremId = useId()

  const verdict = proofPair(numbers.derivation, numbers.theorem)
  const decoded = decode(numbers.derivation)
  const spelled = decode(numbers.theorem)
  const digits = numbers.derivation.replace(/\s/g, '').length

  const onlyDigits = (text: string) => text.replace(/[^\d\s]/g, '')

  return (
    <section aria-labelledby="godel-derivation" className="rounded-lg border border-stone-300 bg-white p-5">
      <h2 id="godel-derivation" className="text-sm font-semibold tracking-wide text-stone-500 uppercase">
        A derivation and its number
      </h2>

      <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
        <span className="text-stone-600">Load the derivation of:</span>
        {EXAMPLES.map((example) => (
          <button
            key={example.id}
            type="button"
            onClick={() => setNumbers(numbersFor(example))}
            title={example.meaning}
            className="rounded border border-stone-300 px-2 py-0.5 font-mono tracking-wider hover:bg-stone-100"
          >
            {example.goal}
          </button>
        ))}
      </div>

      <label htmlFor={derivationId} className="mt-4 block text-sm">
        First number: a whole derivation
      </label>
      <textarea
        id={derivationId}
        value={numbers.derivation}
        onChange={(event) => setNumbers({ ...numbers, derivation: onlyDigits(event.target.value) })}
        rows={6}
        inputMode="numeric"
        spellCheck={false}
        className="mt-1 block w-full rounded border border-stone-300 px-3 py-2 font-mono text-xs leading-relaxed"
      />
      <p className="mt-1 text-xs text-stone-600">{withCommas(digits)} digits. That's one number.</p>

      <label htmlFor={theoremId} className="mt-3 block text-sm">
        Second number: one string
      </label>
      <textarea
        id={theoremId}
        value={numbers.theorem}
        onChange={(event) => setNumbers({ ...numbers, theorem: onlyDigits(event.target.value) })}
        rows={2}
        inputMode="numeric"
        spellCheck={false}
        className="mt-1 block w-full rounded border border-stone-300 px-3 py-2 font-mono text-xs leading-relaxed"
      />
      {spelled.ok && spelled.value.lines.length === 1 && (
        <p className="mt-1 text-xs text-stone-600">
          Which spells <span className="font-mono tracking-wider">{spelled.value.lines[0]}</span>.
        </p>
      )}

      <div aria-live="polite" className="mt-4 text-sm leading-relaxed">
        {verdict.isPair ? (
          <>
            <p>
              <strong className="text-emerald-800">Yes, these two numbers are a proof-pair.</strong> The
              first spells a derivation in which every line follows, and the second spells its last
              line.
            </p>
            <p className="mt-2 text-stone-700">
              Here's the derivation the first number spells. Nothing in the number says which rule
              each line came from. The checker worked those out by itself.
            </p>
            <div className="mt-2 max-h-96 overflow-y-auto rounded bg-stone-50 px-2 py-2">
              <ProofView proof={verdict.proof} showWords={false} />
            </div>
          </>
        ) : (
          <>
            <p className="text-red-800">
              <strong>No, these two numbers are not a proof-pair.</strong> {verdict.reason}
            </p>
            {decoded.ok && (
              <ol className="mt-2 max-h-72 space-y-0.5 overflow-y-auto rounded bg-stone-50 px-3 py-2 font-mono text-xs tracking-wider">
                {decoded.value.lines.map((line, index) => (
                  <li
                    key={index}
                    className={`break-all ${index === verdict.line ? 'rounded bg-red-100 px-1 text-red-900' : 'text-stone-700'}`}
                  >
                    {line || ' '}
                  </li>
                ))}
              </ol>
            )}
          </>
        )}
      </div>

      <p className="mt-3 text-xs text-stone-600">
        Change any digit in either box and the answer is worked out again. It always gets worked out.
        Checking a derivation somebody hands you is a job with an end to it.
      </p>
    </section>
  )
}

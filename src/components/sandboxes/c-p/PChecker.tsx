import { useState } from 'react'
import {
  decide,
  parsePString,
  proofOf,
  readForm,
  readingIsTrue,
  type PString,
  type PVerdict,
} from '../../../systems/c-p/p'
import { PProofView } from './PProofView'

const EXAMPLES = ['P-----', 'P----', '---DND-----', '---DND------', '-------DF---', 'P-', '--DN--']

/** Derivations longer than this are counted rather than shown. */
const LONGEST_DERIVATION_SHOWN = 150

interface PCheckerProps {
  readonly showMeaning: boolean
}

export function PChecker({ showMeaning }: PCheckerProps) {
  const [input, setInput] = useState(EXAMPLES[0] ?? '')
  const parsed = parsePString(input)

  return (
    <section aria-labelledby="p-checker" className="rounded-lg border border-stone-300 bg-white p-5">
      <h2 id="p-checker" className="text-sm font-semibold tracking-wide text-stone-500 uppercase">
        Is it a theorem?
      </h2>

      <label className="mt-3 block text-sm">
        Type any string of P, D, N, F, and hyphens
        <input
          type="text"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          maxLength={120}
          spellCheck={false}
          autoCapitalize="none"
          autoCorrect="off"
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
        {parsed.ok ? (
          <Answer string={parsed.value} verdict={decide(parsed.value)} showMeaning={showMeaning} />
        ) : (
          <p className="text-red-800">{parsed.error.message}</p>
        )}
      </div>
    </section>
  )
}

interface AnswerProps {
  readonly string: PString
  readonly verdict: PVerdict
  readonly showMeaning: boolean
}

function Answer({ string, verdict, showMeaning }: AnswerProps) {
  return (
    <div className="space-y-3">
      <p className="overflow-x-auto font-mono text-base tracking-widest">{string}</p>
      <VerdictText verdict={verdict} showMeaning={showMeaning} />
      {showMeaning && <Reading verdict={verdict} />}
    </div>
  )
}

function VerdictText({ verdict, showMeaning }: Omit<AnswerProps, 'string'>) {
  if (verdict.kind === 'not-a-theorem') {
    return verdict.reason === 'not-well-formed' ? (
      <p>
        <strong>Not a theorem.</strong> It isn't even well-formed, which means it doesn't have the
        right shape to be one. {verdict.formError.message}
      </p>
    ) : (
      <p>
        <strong>Not a theorem.</strong> {verdict.explanation}
      </p>
    )
  }

  const proof = proofOf(verdict.form)
  if (!proof) return null

  if (proof.length === 1) {
    return (
      <p>
        <strong>A theorem.</strong> It's an axiom, so there's nothing to derive.
      </p>
    )
  }

  if (proof.length > LONGEST_DERIVATION_SHOWN) {
    return (
      <p>
        <strong>A theorem.</strong> Its derivation runs to {proof.length} lines, which is more than
        I'm going to print here. Try a shorter string to see one written out.
      </p>
    )
  }

  return (
    <div>
      <p>
        <strong>A theorem.</strong> Here's a derivation, in {proof.length} lines.
      </p>
      <div className="mt-2 max-h-72 overflow-y-auto rounded bg-stone-50 px-3 py-2">
        <PProofView proof={proof} showMeaning={showMeaning} />
      </div>
    </div>
  )
}

function Reading({ verdict }: { readonly verdict: PVerdict }) {
  if (!('form' in verdict)) {
    return (
      <p className="border-t border-stone-200 pt-3">
        There's no reading to offer. Only a well-formed string says anything at all.
      </p>
    )
  }

  const isTrue = readingIsTrue(verdict.form)

  return (
    <p className="border-t border-stone-200 pt-3">
      Read as a statement about numbers, it says “{readForm(verdict.form)}.”{' '}
      {isTrue === true && "That's true, and the string is a theorem."}
      {isTrue === false && "That's false, and the string is not a theorem."}
      {isTrue === null &&
        "The system only ever checks divisors from 2 on up, so this isn't something it has a way to say."}
    </p>
  )
}

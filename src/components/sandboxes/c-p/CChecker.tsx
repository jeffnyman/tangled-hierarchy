import { useState } from 'react'
import { decideC, parseCString, readC, type CString, type CVerdict } from '../../../systems/c-p/c'

const EXAMPLES = ['C------', 'C-----', 'C---------', 'C-------', 'C-', '--C--']

interface CCheckerProps {
  readonly showMeaning: boolean
}

export function CChecker({ showMeaning }: CCheckerProps) {
  const [input, setInput] = useState(EXAMPLES[0] ?? '')
  const parsed = parseCString(input)

  return (
    <section aria-labelledby="c-checker" className="rounded-lg border border-stone-300 bg-white p-5">
      <h2 id="c-checker" className="text-sm font-semibold tracking-wide text-stone-500 uppercase">
        Is it a theorem?
      </h2>

      <label className="mt-3 block text-sm">
        Type a C followed by hyphens
        <input
          type="text"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          maxLength={200}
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
          <Answer string={parsed.value} verdict={decideC(parsed.value)} showMeaning={showMeaning} />
        ) : (
          <p className="text-red-800">{parsed.error.message}</p>
        )}
      </div>
    </section>
  )
}

interface AnswerProps {
  readonly string: CString
  readonly verdict: CVerdict
  readonly showMeaning: boolean
}

function Answer({ string, verdict, showMeaning }: AnswerProps) {
  const reading = readC(string)

  return (
    <div className="space-y-3">
      <p className="overflow-x-auto font-mono text-base tracking-widest">{string}</p>
      <VerdictText string={string} verdict={verdict} />
      {showMeaning && reading && (
        <p className="border-t border-stone-200 pt-3">
          Read as a statement about numbers, it says “{reading}.”{' '}
          {verdict.kind === 'theorem'
            ? "That's true, and the string is a theorem."
            : "That's false, and the string is not a theorem."}
        </p>
      )}
    </div>
  )
}

function VerdictText({ string, verdict }: Omit<AnswerProps, 'showMeaning'>) {
  if (verdict.kind === 'theorem') {
    return (
      <div>
        <p>
          <strong>A theorem.</strong> Here's a tq derivation that ends somewhere the C rule can pick
          up from.
        </p>
        <ol className="mt-2 max-h-48 overflow-y-auto rounded bg-stone-50 px-3 py-2 font-mono text-xs tracking-widest text-stone-700">
          {verdict.derivation.map((step, index) => (
            <li key={step} className="break-all">
              {index > 0 && <span className="mr-2 text-stone-400">↓</span>}
              {step}
            </li>
          ))}
          <li className="break-all text-stone-900">
            <span className="mr-2 text-stone-400">↓</span>
            {string}
          </li>
        </ol>
      </div>
    )
  }

  if (verdict.reason === 'not-well-formed') {
    return (
      <p>
        <strong>Not a theorem.</strong> It isn't even well-formed, which means it doesn't have the
        right shape to be one. {verdict.formError.message}
      </p>
    )
  }

  return (
    <div>
      <p>
        <strong>Not a theorem.</strong> {verdict.explanation}
      </p>
      <table className="mt-2 w-full rounded bg-stone-50 text-left text-xs text-stone-700">
        <thead>
          <tr className="text-stone-500">
            <th className="px-3 pt-2 font-normal">Family starting from</th>
            <th className="px-3 pt-2 font-normal">First theorem that's too long</th>
          </tr>
        </thead>
        <tbody className="font-mono tracking-widest">
          {verdict.attempts.map((attempt) => (
            <tr key={attempt.x}>
              <td className="px-3 py-1 align-top">
                {'-'.repeat(attempt.x)}t-q{'-'.repeat(attempt.x)}
              </td>
              <td className="px-3 py-1 break-all">{attempt.overshoot}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

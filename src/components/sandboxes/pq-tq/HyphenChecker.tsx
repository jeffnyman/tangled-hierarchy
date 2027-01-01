import { useState } from 'react'
import { readTokens, type Interpretation } from '../../../systems/pq-tq/core/interpretation'
import type { HyphenSystem, Operator, Token, Verdict } from '../../../systems/pq-tq/core/system'
import { HyphenStringView } from './HyphenStringView'

interface HyphenCheckerProps<Op extends Operator, S extends string> {
  readonly system: HyphenSystem<Op, S>
  readonly interpretation: Interpretation | null
  /** Strings worth trying, offered as one-click examples. The first is shown to begin with. */
  readonly examples: readonly string[]
}

export function HyphenChecker<Op extends Operator, S extends string>({
  system,
  interpretation,
  examples,
}: HyphenCheckerProps<Op, S>) {
  const [input, setInput] = useState(examples[0] ?? '')
  const headingId = `${system.name}-checker`
  const parsed = system.parse(input)

  return (
    <section aria-labelledby={headingId} className="rounded-lg border border-stone-300 bg-white p-5">
      <h2 id={headingId} className="text-sm font-semibold tracking-wide text-stone-500 uppercase">
        Is it a theorem?
      </h2>

      <label className="mt-3 block text-sm">
        Type any string of {system.operator}, q, and hyphens
        <input
          type="text"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          spellCheck={false}
          autoCapitalize="none"
          autoCorrect="off"
          className="mt-1 block w-full rounded border border-stone-300 px-3 py-2 font-mono text-lg tracking-widest"
        />
      </label>

      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
        <span className="text-stone-600">Or try one of these:</span>
        {examples.map((example) => (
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
          <Answer
            tokens={system.tokenize(parsed.value)}
            verdict={system.decide(parsed.value)}
            interpretation={interpretation}
          />
        ) : (
          <p className="text-red-800">{parsed.error.message}</p>
        )}
      </div>
    </section>
  )
}

interface AnswerProps {
  readonly tokens: readonly Token[]
  readonly verdict: Verdict<string>
  readonly interpretation: Interpretation | null
}

function Answer({ tokens, verdict, interpretation }: AnswerProps) {
  return (
    <div className="space-y-3">
      <div className="overflow-x-auto">
        <HyphenStringView tokens={tokens} interpretation={interpretation} />
      </div>
      <VerdictText verdict={verdict} />
      {interpretation && <Reading tokens={tokens} verdict={verdict} interpretation={interpretation} />}
    </div>
  )
}

function VerdictText({ verdict }: { readonly verdict: Verdict<string> }) {
  if (verdict.kind === 'not-a-theorem' && verdict.reason === 'not-well-formed') {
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
        {verdict.kind === 'theorem' ? (
          <>
            <strong>A theorem.</strong>{' '}
            {verdict.trace.length === 1
              ? "It's an axiom, so there's nothing to derive."
              : "Undo the rule until it can't be undone, and what's left is an axiom."}
          </>
        ) : (
          <>
            <strong>Not a theorem.</strong> {verdict.explanation}
          </>
        )}
      </p>
      {verdict.trace.length > 1 && (
        <ol className="mt-2 max-h-40 overflow-y-auto rounded bg-stone-50 px-3 py-2 font-mono text-xs tracking-widest text-stone-700">
          {verdict.trace.map((step, index) => (
            <li key={step} className="break-all">
              {index > 0 && <span className="mr-2 text-stone-400">↓</span>}
              {step}
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}

function Reading({
  tokens,
  verdict,
  interpretation,
}: AnswerProps & { readonly interpretation: Interpretation }) {
  const sentence = readTokens(tokens, interpretation)
  const form = 'form' in verdict ? verdict.form : null
  const wellFormed = form !== null
  const isTrue = form ? interpretation.isTrue(form) : null

  return (
    <p className="border-t border-stone-200 pt-3">
      Read as {interpretation.name.toLowerCase()}, it says “{sentence}.”{' '}
      {isTrue === true && "That's true, and the string is a theorem."}
      {isTrue === false && "That's false, and the string is not a theorem."}
      {isTrue === null &&
        wellFormed &&
        "That isn't true or false. It isn't anything. The reading is legal, it just doesn't connect to anything."}
      {isTrue === null &&
        !wellFormed &&
        "Whatever you make of that sentence, the system can't say it. Only well-formed strings get to be theorems, so the reading has run ahead of the system here."}
    </p>
  )
}

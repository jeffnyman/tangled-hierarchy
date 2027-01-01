import { useState } from 'react'
import {
  AXIOM,
  decide,
  parseMiuString,
  searchFor,
  type MiuString,
  type RuleApplication,
  type SearchLimits,
  type SearchResult,
  type Verdict,
} from '../../../systems/miu'

interface MiuChallengeProps {
  /** Called when the reader wants to walk through a derivation the search found. */
  readonly onFollow: (derivation: readonly RuleApplication[]) => void
}

/** A hard stop so that raising the other two limits can't lock up the page. */
const MAX_STRINGS = 250_000

type Answer =
  | { readonly kind: 'none' }
  | { readonly kind: 'invalid'; readonly message: string }
  | {
      readonly kind: 'searched'
      readonly target: MiuString
      readonly limits: SearchLimits
      readonly result: SearchResult
    }
  | { readonly kind: 'decided'; readonly target: MiuString; readonly verdict: Verdict }

export function MiuChallenge({ onFollow }: MiuChallengeProps) {
  const [input, setInput] = useState('MU')
  const [maxLength, setMaxLength] = useState(12)
  const [maxDepth, setMaxDepth] = useState(20)
  const [answer, setAnswer] = useState<Answer>({ kind: 'none' })

  function withTarget(respond: (target: MiuString) => Answer) {
    const parsed = parseMiuString(input)
    setAnswer(parsed.ok ? respond(parsed.value) : { kind: 'invalid', message: parsed.error.message })
  }

  function search() {
    withTarget((target) => {
      const limits = { maxLength, maxDepth, maxStrings: MAX_STRINGS }
      return { kind: 'searched', target, limits, result: searchFor(target, limits) }
    })
  }

  function reason() {
    withTarget((target) => ({ kind: 'decided', target, verdict: decide(target) }))
  }

  return (
    <section aria-labelledby="miu-challenge" className="rounded-lg border border-stone-300 bg-white p-5">
      <h2 id="miu-challenge" className="text-sm font-semibold tracking-wide text-stone-500 uppercase">
        Is it a theorem?
      </h2>

      <label className="mt-3 block text-sm">
        The string you're after
        <input
          type="text"
          value={input}
          onChange={(event) => {
            setInput(event.target.value)
            setAnswer({ kind: 'none' })
          }}
          spellCheck={false}
          autoCapitalize="characters"
          className="mt-1 block w-full rounded border border-stone-300 px-3 py-2 font-mono text-lg tracking-widest uppercase"
        />
      </label>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <button
            type="button"
            onClick={search}
            className="w-full rounded bg-stone-800 px-3 py-2 text-sm font-semibold text-white hover:bg-stone-700"
          >
            Search from the inside
          </button>
          <p className="mt-1.5 text-xs text-stone-600">
            Tries every move from {AXIOM}, then every move from those, and so on.
          </p>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-stone-600">
            <label className="flex items-center gap-1.5">
              Longest string
              <input
                type="number"
                min={2}
                max={24}
                value={maxLength}
                onChange={(event) => setMaxLength(clamp(event.target.valueAsNumber, 2, 24, maxLength))}
                className="w-14 rounded border border-stone-300 px-1.5 py-0.5 font-mono"
              />
            </label>
            <label className="flex items-center gap-1.5">
              Most steps
              <input
                type="number"
                min={1}
                max={60}
                value={maxDepth}
                onChange={(event) => setMaxDepth(clamp(event.target.valueAsNumber, 1, 60, maxDepth))}
                className="w-14 rounded border border-stone-300 px-1.5 py-0.5 font-mono"
              />
            </label>
          </div>
        </div>

        <div>
          <button
            type="button"
            onClick={reason}
            className="w-full rounded border border-stone-800 px-3 py-2 text-sm font-semibold hover:bg-stone-100"
          >
            Reason from the outside
          </button>
          <p className="mt-1.5 text-xs text-stone-600">
            Makes no moves at all. Just looks at the string and thinks about the rules.
          </p>
        </div>
      </div>

      <div aria-live="polite" className="mt-4 text-sm leading-relaxed">
        {answer.kind === 'invalid' && <p className="text-red-800">{answer.message}</p>}
        {answer.kind === 'searched' && (
          <SearchAnswer
            target={answer.target}
            limits={answer.limits}
            result={answer.result}
            onFollow={onFollow}
          />
        )}
        {answer.kind === 'decided' && <DecidedAnswer target={answer.target} verdict={answer.verdict} />}
      </div>
    </section>
  )
}

interface SearchAnswerProps {
  readonly target: MiuString
  readonly limits: SearchLimits
  readonly result: SearchResult
  readonly onFollow: (derivation: readonly RuleApplication[]) => void
}

function SearchAnswer({ target, limits, result, onFollow }: SearchAnswerProps) {
  const explored = result.explored.toLocaleString('en-US')

  switch (result.kind) {
    case 'found':
      return (
        <div>
          <p>
            <strong>Found it.</strong> <Mono>{target}</Mono> is a theorem, and the shortest way there
            takes {plural(result.derivation.length, 'step')}. The search looked at{' '}
            {plural(result.explored, 'string', explored)} along the way.
          </p>
          <p className="mt-2 font-mono tracking-wider break-all text-stone-700">
            {[AXIOM, ...result.derivation.map((step) => step.result)].join(' → ')}
          </p>
          {result.derivation.length > 0 && (
            <button
              type="button"
              onClick={() => onFollow(result.derivation)}
              className="mt-2 rounded border border-stone-300 px-2.5 py-1 hover:bg-stone-100"
            >
              Walk through it above
            </button>
          )}
        </div>
      )

    case 'exhausted':
      return (
        <p>
          <strong>Didn't find it.</strong> The search looked at all{' '}
          {plural(result.explored, 'string', explored)} you can reach in {limits.maxDepth} steps or
          fewer without ever going past {limits.maxLength} symbols, and <Mono>{target}</Mono> wasn't
          one of them. Notice that this isn't a "no." A derivation might need a longer string, or
          more steps, than the search was allowed.
        </p>
      )

    case 'gave-up':
      return (
        <p>
          <strong>Gave up.</strong> The search looked at {explored} strings and hit its budget
          before it ran out of things to try. <Mono>{target}</Mono> hadn't turned up yet. That isn't
          a "no" either. It's just where the search stopped.
        </p>
      )
  }
}

function DecidedAnswer({ target, verdict }: { target: MiuString; verdict: Verdict }) {
  if (verdict.kind === 'not-a-theorem') {
    return (
      <p>
        <strong>
          <Mono>{target}</Mono> is not a theorem.
        </strong>{' '}
        {verdict.explanation} No search will ever find it, no matter how long it runs.
      </p>
    )
  }

  return (
    <p>
      <strong>
        <Mono>{target}</Mono> is a theorem.
      </strong>{' '}
      It's an M followed by nothing but I's and U's, and it has{' '}
      {plural(verdict.iCount, 'I', undefined, "I's")}. Divide {verdict.iCount} by 3 and the remainder
      is {verdict.remainder}, not 0. Every string like that can be derived. (This doesn't tell you{' '}
      <em>how</em>. For that, you search.)
    </p>
  )
}

function Mono({ children }: { children: string }) {
  return <span className="font-mono tracking-wider break-all">{children}</span>
}

function plural(count: number, noun: string, shown?: string, pluralNoun?: string): string {
  return `${shown ?? count} ${count === 1 ? noun : (pluralNoun ?? `${noun}s`)}`
}

function clamp(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback
  return Math.min(max, Math.max(min, Math.round(value)))
}

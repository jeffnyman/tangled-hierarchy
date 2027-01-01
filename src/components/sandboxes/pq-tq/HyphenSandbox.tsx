import { useState } from 'react'
import type { Interpretation } from '../../../systems/pq-tq/core/interpretation'
import type { HyphenSystem, Operator } from '../../../systems/pq-tq/core/system'
import { HyphenBuilder } from './HyphenBuilder'
import { HyphenChecker } from './HyphenChecker'

interface HyphenSandboxProps<Op extends Operator, S extends string> {
  readonly system: HyphenSystem<Op, S>
  /** The ways of reading the symbols that the reader can switch between. */
  readonly interpretations: readonly Interpretation[]
  /** Strings worth trying in the checker. */
  readonly examples: readonly string[]
}

/** The sandbox shared by the pq-system and the tq-system, which differ only in their rules. */
export function HyphenSandbox<Op extends Operator, S extends string>({
  system,
  interpretations,
  examples,
}: HyphenSandboxProps<Op, S>) {
  const [chosenId, setChosenId] = useState<string | null>(null)
  const interpretation = interpretations.find((option) => option.id === chosenId) ?? null
  const groupName = `${system.name}-interpretation`

  return (
    <div className="space-y-6 text-stone-900">
      <fieldset className="rounded-lg border border-stone-300 bg-white p-5">
        <legend className="px-1 text-sm font-semibold tracking-wide text-stone-500 uppercase">
          Read the symbols as
        </legend>
        <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
          <label className="flex items-center gap-1.5">
            <input
              type="radio"
              name={groupName}
              checked={interpretation === null}
              onChange={() => setChosenId(null)}
            />
            Nothing at all
          </label>
          {interpretations.map((option) => (
            <label key={option.id} className="flex items-center gap-1.5">
              <input
                type="radio"
                name={groupName}
                checked={interpretation === option}
                onChange={() => setChosenId(option.id)}
              />
              {option.name}
            </label>
          ))}
        </div>
        <p className="mt-3 text-xs text-stone-600">
          {interpretation
            ? `${system.operator} is read as “${interpretation.operator},” q as “${interpretation.q},” and a run of hyphens as “${interpretation.hyphensLabel(3)}” when there are three of them. The strings and the rule haven't changed at all.`
            : 'No meaning attached. The symbols are just shapes, which is all the system itself ever sees.'}
        </p>
      </fieldset>

      <HyphenBuilder system={system} interpretation={interpretation} />
      <HyphenChecker system={system} interpretation={interpretation} examples={examples} />
    </div>
  )
}

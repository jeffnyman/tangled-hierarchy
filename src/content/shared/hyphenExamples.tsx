import { readTokens, type Interpretation } from '../../systems/pq-tq/core/interpretation'
import type { HyphenSystem, Operator } from '../../systems/pq-tq/core/system'

/**
 * Worked examples for the pq-system and tq-system guides.
 *
 * Each one is computed by the engine rather than typed in, so the prose can't
 * drift out of step with the system it's describing.
 */
export function createHyphenExamples<Op extends Operator, S extends string, Id extends string>(
  system: HyphenSystem<Op, S>,
  interpretations: readonly Interpretation<Id>[],
) {
  /** The axiom that starts with a given number of hyphens. */
  function Axiom({ x }: { readonly x: number }) {
    return <code>{system.axiom(x)}</code>
  }

  /** One application of the rule, shown as before and after. */
  function RuleStep({ from }: { readonly from: string }) {
    const parsed = system.parse(from)
    if (!parsed.ok) return <span className="text-red-800">{parsed.error.message}</span>

    const result = system.applyRule(parsed.value)
    if (!result.ok) return <span className="text-red-800">{result.error.message}</span>

    return (
      <span className="rule-example">
        <code>{parsed.value}</code> → <code>{result.value}</code>
      </span>
    )
  }

  /** What a string says under one of the interpretations. */
  function Reading({ of, as }: { readonly of: string; readonly as: Id }) {
    const parsed = system.parse(of)
    if (!parsed.ok) return <span className="text-red-800">{parsed.error.message}</span>

    const interpretation = interpretations.find((candidate) => candidate.id === as)
    if (!interpretation) return <span className="text-red-800">No such reading: {as}</span>

    return <q>{readTokens(system.tokenize(parsed.value), interpretation)}</q>
  }

  return { Axiom, RuleStep, Reading }
}

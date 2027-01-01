import {
  applyRule,
  axiom,
  interpretationById,
  parsePqString,
  read,
  type InterpretationId,
} from '../../systems/pq-tq/pq'

// Worked examples for the guide. Each one is computed by the engine rather
// than typed in, so the prose can't drift out of step with the system.

/** The axiom that starts with a given number of hyphens. */
export function Axiom({ x }: { readonly x: number }) {
  return <code>{axiom(x)}</code>
}

/** One application of the rule, shown as before and after. */
export function RuleStep({ from }: { readonly from: string }) {
  const parsed = parsePqString(from)
  if (!parsed.ok) return <span className="text-red-800">{parsed.error.message}</span>

  const result = applyRule(parsed.value)
  if (!result.ok) return <span className="text-red-800">{result.error.message}</span>

  return (
    <span className="rule-example">
      <code>{parsed.value}</code> → <code>{result.value}</code>
    </span>
  )
}

/** What a string says under one of the interpretations. */
export function Reading({ of, as }: { readonly of: string; readonly as: InterpretationId }) {
  const parsed = parsePqString(of)
  if (!parsed.ok) return <span className="text-red-800">{parsed.error.message}</span>

  return <q>{read(parsed.value, interpretationById(as))}</q>
}

import { applicationsOf, parseMiuString, type RuleNumber } from '../../systems/miu'

interface RuleExampleProps {
  /** The string to start from. */
  readonly from: string
  /** The rule to show off. */
  readonly rule: RuleNumber
}

/**
 * A worked example of one rule, computed by the real engine rather than typed
 * in by hand, so the prose can't drift out of step with the system.
 */
export function RuleExample({ from, rule }: RuleExampleProps) {
  const parsed = parseMiuString(from)
  if (!parsed.ok) return <span className="text-red-800">{parsed.error.message}</span>

  const results = applicationsOf(parsed.value)
    .filter((move) => move.rule === rule)
    .map((move) => move.result)
  const distinct = [...new Set(results)]

  if (distinct.length === 0) {
    return (
      <span className="rule-example">
        <code>{parsed.value}</code> (rule {rule} doesn't apply)
      </span>
    )
  }

  return (
    <span className="rule-example">
      <code>{parsed.value}</code> → {' '}
      {distinct.map((result, index) => (
        <span key={result}>
          {index > 0 && ' or '}
          <code>{result}</code>
        </span>
      ))}
    </span>
  )
}

import { StringOverNumber } from '../../components/sandboxes/miu/StringOverNumber'
import {
  applicationsOf,
  arithmeticApplicationsOf,
  parseMiuString,
  toNumber,
  type RuleNumber,
} from '../../systems/miu'

/*
 * Worked examples for this guide, computed by the engine rather than typed
 * in, so the prose can't drift out of step with the system.
 */

function Problem({ children }: { readonly children: string }) {
  return <span className="text-red-800">{children}</span>
}

/** The number a string spells. */
export function Num({ of }: { readonly of: string }) {
  const parsed = parseMiuString(of)
  if (!parsed.ok) return <Problem>{parsed.error.message}</Problem>
  return <code>{toNumber(parsed.value).toString()}</code>
}

/** A string with its number underneath, digit below symbol. */
export function Pair({ of }: { readonly of: string }) {
  const parsed = parseMiuString(of)
  if (!parsed.ok) return <Problem>{parsed.error.message}</Problem>

  return (
    <div className="mt-5 rounded bg-stone-100 px-4 py-3">
      <StringOverNumber string={parsed.value} size="large" />
    </div>
  )
}

interface StepProps {
  readonly from: string
  readonly rule: RuleNumber
}

/** One rule applied once, shown on the string and then on the number. */
export function Step({ from, rule }: StepProps) {
  const parsed = parseMiuString(from)
  if (!parsed.ok) return <Problem>{parsed.error.message}</Problem>

  const onString = applicationsOf(parsed.value).find((move) => move.rule === rule)
  const onNumber = arithmeticApplicationsOf(toNumber(parsed.value)).find((move) => move.rule === rule)

  if (!onString || !onNumber) {
    return <Problem>{`Rule ${rule} doesn't apply to ${parsed.value}.`}</Problem>
  }

  return (
    <span className="rule-example">
      <code>{parsed.value}</code> → <code>{onString.result}</code>
      <br />
      <code>{onNumber.before}</code> → <code>{onNumber.after}</code>, which is{' '}
      <code>{onNumber.result.toString()}</code>
    </span>
  )
}

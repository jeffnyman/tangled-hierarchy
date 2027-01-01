import { axiom, isAxiomForm, undoRule } from './rules'
import { analyze, type FormError, type PqForm, type PqString } from './strings'

export type Verdict =
  | {
      readonly kind: 'theorem'
      readonly form: PqForm
      /** The string, then each shorter string reached by undoing the rule, ending at an axiom. */
      readonly trace: readonly PqString[]
    }
  | {
      readonly kind: 'not-a-theorem'
      readonly reason: 'not-well-formed'
      readonly formError: FormError
    }
  | {
      readonly kind: 'not-a-theorem'
      readonly reason: 'no-axiom-underneath'
      readonly form: PqForm
      /** The string, then each shorter string, ending where the rule can't be undone any further. */
      readonly trace: readonly PqString[]
      readonly explanation: string
    }

/**
 * Decides whether a string is a theorem, using nothing but the system's own
 * axiom schema and rule.
 *
 * The rule only lengthens strings. So any theorem that isn't an axiom came
 * from exactly one shorter string, and that one from a shorter one still.
 * Undo the rule until it can't be undone, and look at what's left. Either
 * it's an axiom, or the string was never a theorem.
 *
 * Nothing here knows what addition is.
 */
export function decide(string: PqString): Verdict {
  const form = analyze(string)

  if (!form.ok) {
    return { kind: 'not-a-theorem', reason: 'not-well-formed', formError: form.error }
  }

  const trace: PqString[] = [string]
  let current = string

  for (let undone = undoRule(current); undone.ok; undone = undoRule(current)) {
    current = undone.value
    trace.push(current)
  }

  const bottom = analyze(current)
  if (!bottom.ok) throw new Error('Undoing the rule always leaves a well-formed string.')

  if (isAxiomForm(bottom.value)) {
    return { kind: 'theorem', form: form.value, trace }
  }

  const steps = trace.length - 1
  const arrival =
    steps === 0
      ? `The rule can't be undone on ${string} at all`
      : `Undo the rule ${steps === 1 ? 'once' : `${steps} times`} and you reach ${current}, where it can't be undone any further`

  return {
    kind: 'not-a-theorem',
    reason: 'no-axiom-underneath',
    form: form.value,
    trace,
    explanation: `${arrival}. That isn't an axiom. The only axiom that starts with ${describeHyphens(bottom.value.x)} is ${axiom(bottom.value.x)}.`,
  }
}

/**
 * The shortcut a person spots after a minute of playing: the first two hyphen
 * groups add up to the third.
 *
 * This is a fact about the system seen from outside. It always agrees with
 * `decide`, but the system itself never computes it.
 */
export function groupsAddUp(form: PqForm): boolean {
  return form.x + form.y === form.z
}

function describeHyphens(count: number): string {
  return count === 1 ? 'one hyphen' : `${count} hyphens`
}

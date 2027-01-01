import { err, ok, type Result } from '../../shared/result'
import { analyze, formString, type PqForm, type PqString } from './strings'

/**
 * The pq-system has infinitely many axioms, so they can't be listed. They're
 * described by a pattern instead, which is called an axiom schema.
 */
export const AXIOM_SCHEMA = {
  pattern: 'xp-qx-',
  summary: 'Pick any run of hyphens for x. Then x, p, one hyphen, q, x again, and one more hyphen is an axiom.',
} as const

export const RULE = {
  pattern: 'xpyqz → xpy-qz-',
  summary:
    'If a string has the shape x p y q z, where x, y, and z are runs of hyphens, you can add one hyphen just before the q and one more at the very end.',
} as const

/**
 * The axiom that starts with a given number of hyphens.
 *
 * The book says x is "composed of hyphens only." This project reads that as
 * at least one hyphen, so there is no axiom that starts with a bare p.
 */
export function axiom(x: number): PqString {
  if (!Number.isInteger(x) || x < 1) {
    throw new RangeError('An axiom starts with at least one hyphen.')
  }
  return formString({ x, y: 1, z: x + 1 })
}

export function isAxiomForm(form: PqForm): boolean {
  return form.y === 1 && form.z === form.x + 1
}

export function isAxiom(string: PqString): boolean {
  const form = analyze(string)
  return form.ok && isAxiomForm(form.value)
}

export type RuleError =
  | { readonly kind: 'not-well-formed'; readonly message: string }
  | { readonly kind: 'nothing-to-remove'; readonly message: string }

/**
 * Applies the system's one rule.
 *
 * The rule cares only about shape. It will happily lengthen a well-formed
 * string that isn't a theorem, and the result won't be a theorem either.
 */
export function applyRule(string: PqString): Result<PqString, RuleError> {
  const form = analyze(string)

  if (!form.ok) {
    return err({
      kind: 'not-well-formed',
      message: `The rule only applies to a string with the shape x p y q z. ${form.error.message}`,
    })
  }

  const { x, y, z } = form.value
  return ok(formString({ x, y: y + 1, z: z + 1 }))
}

/**
 * Runs the rule backward: takes one hyphen away from just before the q and
 * one from the very end.
 *
 * This is what makes the system decidable. The rule only ever lengthens, so
 * running it backward only ever shortens, and that can't go on forever.
 */
export function undoRule(string: PqString): Result<PqString, RuleError> {
  const form = analyze(string)

  if (!form.ok) {
    return err({
      kind: 'not-well-formed',
      message: `The rule only applies to a string with the shape x p y q z. ${form.error.message}`,
    })
  }

  const { x, y, z } = form.value

  if (y === 1 || z === 1) {
    const where = y === 1 ? 'between the p and the q' : 'after the q'
    return err({
      kind: 'nothing-to-remove',
      message: `The rule can't have produced ${string}. It always leaves at least two hyphens ${where}, and there's only one.`,
    })
  }

  return ok(formString({ x, y: y - 1, z: z - 1 }))
}

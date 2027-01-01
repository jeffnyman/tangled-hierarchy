import { err, ok } from '../../shared/result'
import {
  createHyphenSystem,
  type DerivationNode,
  type HyphenForm,
  type Token as HyphenToken,
  type Verdict as HyphenVerdict,
} from '../core/system'

declare const pqBrand: unique symbol

/**
 * A string made of nothing but p, q, and hyphens.
 *
 * That's all this type promises. Whether the string is well-formed, let alone
 * a theorem, is a separate question.
 */
export type PqString = string & { readonly [pqBrand]: true }

export type PqForm = HyphenForm
export type Token = HyphenToken<'p'>
export type Verdict = HyphenVerdict<PqString>
export type PqDerivationNode = DerivationNode<PqString>

/**
 * The pq-system.
 *
 * It has infinitely many axioms, so they can't be listed. They're described
 * by a pattern instead, which is called an axiom schema: xp-qx-, where x is
 * any run of hyphens. The book says x is "composed of hyphens only." This
 * project reads that as at least one hyphen, so there is no axiom that starts
 * with a bare p.
 */
export const pqSystem = createHyphenSystem<'p', PqString>({
  name: 'pq',
  operator: 'p',
  axiomPattern: 'xp-qx-',
  rulePattern: 'xpyqz → xpy-qz-',
  ruleSummary: 'Add one hyphen just before the q, and one more at the very end.',
  axiomForm: (x) => ({ x, y: 1, z: x + 1 }),
  applyToForm: ({ x, y, z }) => ({ x, y: y + 1, z: z + 1 }),
  undoForm: ({ x, y, z }) => {
    if (y === 1 || z === 1) {
      const where = y === 1 ? 'between the p and the q' : 'after the q'
      return err(`It always leaves at least two hyphens ${where}, and there's only one.`)
    }
    return ok({ x, y: y - 1, z: z - 1 })
  },
})

export const {
  parse: parsePqString,
  tokenize,
  analyze,
  formString,
  axiom,
  isAxiom,
  isAxiomForm,
  applyRule,
  undoRule,
  startFromAxiom,
  extend,
  decide,
} = pqSystem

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

import { err, ok } from '../../shared/result'
import {
  createHyphenSystem,
  type DerivationNode,
  type HyphenForm,
  type Token as HyphenToken,
  type Verdict as HyphenVerdict,
} from '../core/system'

declare const tqBrand: unique symbol

/**
 * A string made of nothing but t, q, and hyphens.
 *
 * That's all this type promises. Whether the string is well-formed, let alone
 * a theorem, is a separate question.
 */
export type TqString = string & { readonly [tqBrand]: true }

export type TqForm = HyphenForm
export type Token = HyphenToken<'t'>
export type Verdict = HyphenVerdict<TqString>
export type TqDerivationNode = DerivationNode<TqString>

/**
 * The tq-system.
 *
 * Its axiom schema is xt-qx, where x is any run of hyphens. As with the
 * pq-system, this project reads that as at least one hyphen.
 *
 * Its rule appends a whole copy of x to the end, where the pq-system's rule
 * appended a single hyphen. That one difference is the difference between
 * multiplication and addition.
 */
export const tqSystem = createHyphenSystem<'t', TqString>({
  name: 'tq',
  operator: 't',
  axiomPattern: 'xt-qx',
  rulePattern: 'xtyqz → xty-qzx',
  ruleSummary: 'Add one hyphen just before the q, and a whole copy of x at the very end.',
  axiomForm: (x) => ({ x, y: 1, z: x }),
  applyToForm: ({ x, y, z }) => ({ x, y: y + 1, z: z + x }),
  undoForm: ({ x, y, z }) => {
    if (y === 1) {
      return err("It always leaves at least two hyphens between the t and the q, and there's only one.")
    }
    if (z <= x) {
      return err(
        `It always leaves more hyphens after the q than there are before the t. Here there ${z === 1 ? 'is' : 'are'} ${z} after and ${x} before.`,
      )
    }
    return ok({ x, y: y - 1, z: z - x })
  },
})

export const {
  parse: parseTqString,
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
} = tqSystem

/**
 * The shortcut a person spots after a minute of playing: the first hyphen
 * group times the second gives the third.
 *
 * This is a fact about the system seen from outside. It always agrees with
 * `decide`, but the system itself never computes it.
 */
export function groupsMultiply(form: TqForm): boolean {
  return form.x * form.y === form.z
}

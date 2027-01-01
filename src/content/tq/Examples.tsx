import { INTERPRETATIONS, stringForProduct, tqSystem } from '../../systems/pq-tq/tq'
import { createHyphenExamples } from '../shared/hyphenExamples'

export const { Axiom, RuleStep, Reading } = createHyphenExamples(tqSystem, INTERPRETATIONS)

/** The theorem that says one number times another equals their product. */
export function Product({ a, b }: { readonly a: number; readonly b: number }) {
  return <code>{stringForProduct(a, b)}</code>
}

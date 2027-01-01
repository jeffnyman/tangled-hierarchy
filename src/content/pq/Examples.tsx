import { INTERPRETATIONS, pqSystem } from '../../systems/pq-tq/pq'
import { createHyphenExamples } from '../shared/hyphenExamples'

export const { Axiom, RuleStep, Reading } = createHyphenExamples(pqSystem, INTERPRETATIONS)

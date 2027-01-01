import { INTERPRETATIONS, pqSystem } from '../../../systems/pq-tq/pq'
import { HyphenSandbox } from './HyphenSandbox'

const EXAMPLES = ['--p---q-----', '--p--q---', '-p-q--', '--p--p--q------', '-q--p---']

export function PqSandbox() {
  return <HyphenSandbox system={pqSystem} interpretations={INTERPRETATIONS} examples={EXAMPLES} />
}

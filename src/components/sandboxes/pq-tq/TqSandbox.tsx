import { INTERPRETATIONS, tqSystem } from '../../../systems/pq-tq/tq'
import { HyphenSandbox } from './HyphenSandbox'

const EXAMPLES = ['--t---q------', '--t--q-----', '---t-q---', '--t--t--q--------', '-t-----q-----']

export function TqSandbox() {
  return <HyphenSandbox system={tqSystem} interpretations={INTERPRETATIONS} examples={EXAMPLES} />
}

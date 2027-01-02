import { Converter } from './Converter'
import { DerivationNumber } from './DerivationNumber'
import { QuinePanel } from './QuinePanel'

export function GodelSandbox() {
  return (
    <div className="space-y-6 text-stone-900">
      <Converter />
      <DerivationNumber />
      <QuinePanel />
    </div>
  )
}

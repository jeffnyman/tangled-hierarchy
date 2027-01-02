import { useState } from 'react'
import { FormulaReader } from './FormulaReader'
import { ProofBuilder } from './ProofBuilder'

export function TntSandbox() {
  const [showWords, setShowWords] = useState(false)

  return (
    <div className="space-y-6 text-stone-900">
      <div className="rounded-lg border border-stone-300 bg-white p-5">
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={showWords}
            onChange={(event) => setShowWords(event.target.checked)}
          />
          Read each line as a statement about numbers
        </label>
        <p className="mt-1 text-xs text-stone-600">
          {showWords
            ? 'S is read as “the successor of,” + and · as “plus” and “times,” ∀ as “for every,” and ∃ as “there is.” A row of S’s ending in 0 is read as the number it stands for.'
            : 'No meaning attached. The symbols are just shapes, which is all the system itself ever sees.'}
        </p>
      </div>

      <ProofBuilder showWords={showWords} />
      <FormulaReader />
    </div>
  )
}

import { useState } from 'react'
import { ProofBuilder } from './ProofBuilder'
import { TheoremChecker } from './TheoremChecker'

export function PropCalcSandbox() {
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
          Read the symbols as words
        </label>
        <p className="mt-1 text-xs text-stone-600">
          {showWords
            ? '∧ is read as “and,” ∨ as “or,” ⊃ as “if ... then,” and ~ as “not.” P, Q, and R are left alone. They stand for whole statements, and the system never says which.'
            : 'No meaning attached. The symbols are just shapes, which is all the system itself ever sees.'}
        </p>
      </div>

      <ProofBuilder showWords={showWords} />
      <TheoremChecker showWords={showWords} />
    </div>
  )
}

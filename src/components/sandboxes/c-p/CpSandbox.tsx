import { useState } from 'react'
import { CBuilder } from './CBuilder'
import { CChecker } from './CChecker'
import { FigureGround } from './FigureGround'
import { PChecker } from './PChecker'
import { PProofBuilder } from './PProofBuilder'

type Which = 'c' | 'p'

const SYSTEMS: readonly { readonly which: Which; readonly label: string }[] = [
  { which: 'c', label: 'C-system' },
  { which: 'p', label: 'P-system' },
]

/**
 * One sandbox for two systems. Both stay mounted while you flip between
 * them, so a derivation you've started in one is still there when you come
 * back from the other.
 */
export function CpSandbox() {
  const [which, setWhich] = useState<Which>('c')
  const [showMeaning, setShowMeaning] = useState(false)

  return (
    <div className="space-y-6 text-stone-900">
      <div className="rounded-lg border border-stone-300 bg-white p-5">
        <div
          role="group"
          aria-label="Choose a system"
          className="grid grid-cols-2 gap-1 rounded bg-stone-100 p-1"
        >
          {SYSTEMS.map((option) => (
            <button
              key={option.which}
              type="button"
              onClick={() => setWhich(option.which)}
              aria-pressed={which === option.which}
              className="rounded py-1.5 text-sm font-semibold text-stone-600 aria-pressed:bg-white aria-pressed:text-stone-900 aria-pressed:shadow-sm"
            >
              {option.label}
            </button>
          ))}
        </div>

        <label className="mt-4 flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={showMeaning}
            onChange={(event) => setShowMeaning(event.target.checked)}
          />
          Read runs of hyphens as numbers
        </label>
        <p className="mt-1 text-xs text-stone-600">
          {showMeaning
            ? "Every string now comes with what it says. The strings and the rules haven't changed at all."
            : 'No meaning attached. The symbols are just shapes, which is all either system ever sees.'}
        </p>
      </div>

      <div className={which === 'c' ? 'space-y-6' : 'hidden'}>
        <CBuilder showMeaning={showMeaning} />
        <CChecker showMeaning={showMeaning} />
      </div>
      <div className={which === 'p' ? 'space-y-6' : 'hidden'}>
        <PProofBuilder showMeaning={showMeaning} />
        <PChecker showMeaning={showMeaning} />
      </div>

      <FigureGround withPrimes={which === 'p'} />
    </div>
  )
}

import { useState } from 'react'
import {
  INTERPRETATIONS,
  interpretationById,
  type InterpretationId,
} from '../../../systems/pq-tq/pq'
import { PqBuilder } from './PqBuilder'
import { PqChecker } from './PqChecker'

type Choice = InterpretationId | 'none'

export function PqSandbox() {
  const [choice, setChoice] = useState<Choice>('none')
  const interpretation = choice === 'none' ? null : interpretationById(choice)

  return (
    <div className="space-y-6 text-stone-900">
      <fieldset className="rounded-lg border border-stone-300 bg-white p-5">
        <legend className="px-1 text-sm font-semibold tracking-wide text-stone-500 uppercase">
          Read the symbols as
        </legend>
        <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
          <Option value="none" label="Nothing at all" choice={choice} onChoose={setChoice} />
          {INTERPRETATIONS.map((option) => (
            <Option
              key={option.id}
              value={option.id}
              label={option.name}
              choice={choice}
              onChoose={setChoice}
            />
          ))}
        </div>
        <p className="mt-3 text-xs text-stone-600">
          {interpretation
            ? `p is read as “${interpretation.p},” q as “${interpretation.q},” and a run of hyphens as ${describeHyphens(interpretation.id)}. The strings and the rule haven't changed at all.`
            : 'No meaning attached. The symbols are just shapes, which is all the system itself ever sees.'}
        </p>
      </fieldset>

      <PqBuilder interpretation={interpretation} />
      <PqChecker interpretation={interpretation} />
    </div>
  )
}

interface OptionProps {
  readonly value: Choice
  readonly label: string
  readonly choice: Choice
  readonly onChoose: (choice: Choice) => void
}

function Option({ value, label, choice, onChoose }: OptionProps) {
  return (
    <label className="flex items-center gap-1.5">
      <input
        type="radio"
        name="pq-interpretation"
        checked={choice === value}
        onChange={() => onChoose(value)}
      />
      {label}
    </label>
  )
}

function describeHyphens(id: InterpretationId): string {
  return id === 'nonsense' ? 'that many apples' : 'the number of hyphens in it'
}

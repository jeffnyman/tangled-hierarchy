import { cString, decideC } from '../../../systems/c-p/c'
import { decide, formString } from '../../../systems/c-p/p'

const LENGTHS = Array.from({ length: 30 }, (_, index) => index + 1)

interface FigureGroundProps {
  /** Whether to show the P-system's theorems underneath the C-system's. */
  readonly withPrimes: boolean
}

/**
 * Which strings are theorems, laid out by length. The filled boxes are the
 * figure. The empty ones are the ground.
 */
export function FigureGround({ withPrimes }: FigureGroundProps) {
  return (
    <section
      aria-labelledby="figure-ground"
      className="rounded-lg border border-stone-300 bg-white p-5"
    >
      <h2
        id="figure-ground"
        className="text-sm font-semibold tracking-wide text-stone-500 uppercase"
      >
        Theorems and gaps
      </h2>
      <p className="mt-3 text-sm text-stone-700">
        Each box stands for one string, and the number in it is how many hyphens the string has. A
        filled box is a theorem. An empty box isn't.
      </p>

      <Row
        label="C, then hyphens"
        isTheorem={(length) => decideC(cString(length)).kind === 'theorem'}
        filled="bg-stone-800 text-white border-stone-800"
      />
      {withPrimes && (
        <Row
          label="P, then hyphens"
          isTheorem={(length) => decide(formString({ kind: 'prime', z: length })).kind === 'theorem'}
          filled="bg-sky-800 text-white border-sky-800"
        />
      )}

      {withPrimes && (
        <p className="mt-3 text-xs text-stone-600">
          Look at the first box in each row. One hyphen is a gap in both.
        </p>
      )}
    </section>
  )
}

interface RowProps {
  readonly label: string
  readonly isTheorem: (length: number) => boolean
  readonly filled: string
}

function Row({ label, isTheorem, filled }: RowProps) {
  return (
    <div className="mt-4">
      <h3 className="text-xs font-semibold text-stone-600">{label}</h3>
      <ul className="mt-1.5 grid grid-cols-10 gap-1">
        {LENGTHS.map((length) => {
          const theorem = isTheorem(length)
          return (
            <li
              key={length}
              aria-label={`${length} ${length === 1 ? 'hyphen' : 'hyphens'}: ${theorem ? 'a theorem' : 'not a theorem'}`}
              className={`rounded border py-1 text-center font-mono text-xs ${theorem ? filled : 'border-stone-300 text-stone-400'}`}
            >
              {length}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

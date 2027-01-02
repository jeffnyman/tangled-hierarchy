import { useId, useState } from 'react'
import {
  CODONS,
  decode,
  encode,
  format,
  normalizeInput,
  parseFormula,
  PUNCTUATION,
  readAloud,
  toAustere,
} from '../../../systems/tnt'
import { FormulaInput } from '../../shared/FormulaInput'
import { CodonsView } from './CodonsView'
import { AUSTERE_HINT, AUSTERE_TOOLBAR, inThrees } from './shared'

const SAMPLES = ['0=0', 'S0=0', '∀a:~Sa=0', '~∃a:(a·a)=SS0', '∀a:∃a′:a′=Sa', '=0)S(']

const BRACKETS = [
  { symbol: '[', name: 'Opening square bracket (push)' },
  { symbol: ']', name: 'Closing square bracket (pop)' },
]

const digitsFor = (text: string) => {
  const encoded = encode(text)
  return encoded.ok ? inThrees(encoded.value.digits) : null
}

/**
 * A string and its Gödel number, side by side. Change either one and the
 * other follows, as long as there's something for it to follow to.
 */
export function Converter() {
  const first = SAMPLES[2] ?? ''
  const [text, setText] = useState(first)
  const [digits, setDigits] = useState(digitsFor(first) ?? '')
  // Which box was typed in last. Its complaints are the ones worth showing.
  const [edited, setEdited] = useState<'string' | 'number'>('string')
  const numberId = useId()

  const encoded = encode(text)
  const decoded = decode(digits)
  const formula = parseFormula(text)

  function changeText(next: string) {
    setText(next)
    setEdited('string')
    const number = digitsFor(next)
    if (number !== null) setDigits(number)
  }

  function changeDigits(next: string) {
    const tidy = next.replace(/[^\d\s]/g, '')
    setDigits(tidy)
    setEdited('number')
    const spelled = decode(tidy)
    if (spelled.ok && spelled.value.lines.length === 1) setText(spelled.value.lines[0] ?? '')
  }

  const inStep = encoded.ok && decoded.ok && encoded.value.digits === digits.replace(/\s/g, '')
  const several = decoded.ok && decoded.value.lines.length > 1

  return (
    <section aria-labelledby="godel-converter" className="rounded-lg border border-stone-300 bg-white p-5">
      <h2 id="godel-converter" className="text-sm font-semibold tracking-wide text-stone-500 uppercase">
        A string and its number
      </h2>

      <details className="mt-3 text-sm">
        <summary className="cursor-pointer font-semibold">The codons</summary>
        <dl className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-x-3 gap-y-1 font-mono">
          {CODONS.map(({ symbol, codon, name }) => (
            <div key={codon} className="flex items-baseline gap-2" title={name}>
              <dt className="w-4 text-center text-base">{symbol}</dt>
              <dd className="text-sky-800">{codon}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-2 text-stone-700">
          And <span className="font-mono text-amber-700">{PUNCTUATION}</span>, which stands for no
          symbol. It goes between one line of a derivation and the next.
        </p>
      </details>

      <div className="mt-3">
        <FormulaInput
          label="The string"
          value={text}
          onChange={changeText}
          normalize={normalizeInput}
          symbols={[...AUSTERE_TOOLBAR, ...BRACKETS]}
          hint={AUSTERE_HINT}
          maxLength={60}
        />
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
        <span className="text-stone-600">Or try one of these:</span>
        {SAMPLES.map((sample) => (
          <button
            key={sample}
            type="button"
            onClick={() => changeText(sample)}
            className="rounded border border-stone-300 px-2 py-0.5 font-mono tracking-wider hover:bg-stone-100"
          >
            {sample}
          </button>
        ))}
      </div>

      <label htmlFor={numberId} className="mt-4 block text-sm">
        Its Gödel number
      </label>
      <textarea
        id={numberId}
        value={digits}
        onChange={(event) => changeDigits(event.target.value)}
        rows={3}
        inputMode="numeric"
        spellCheck={false}
        className="mt-1 block w-full rounded border border-stone-300 px-3 py-2 font-mono text-sm"
      />
      <p className="mt-1 text-xs text-stone-600">
        You can type in this box too. Change a digit and see what happens to the string.
      </p>

      <div aria-live="polite" className="mt-4 text-sm leading-relaxed">
        {edited === 'string' && !encoded.ok && (
          <div className="text-red-800">
            <p>
              <strong>No number.</strong> {encoded.error.message}
            </p>
            {formula.ok && (
              <button
                type="button"
                onClick={() => changeText(format(toAustere(formula.value)))}
                className="mt-2 rounded border border-stone-300 px-3 py-1.5 text-stone-900 hover:bg-stone-100"
              >
                Rewrite it as <span className="font-mono tracking-wider">{format(toAustere(formula.value))}</span>
              </button>
            )}
          </div>
        )}

        {edited === 'number' && !decoded.ok && (
          <p className="text-red-800">
            <strong>Not a Gödel number.</strong> {decoded.error.message}
          </p>
        )}

        {inStep && (
          <>
            <div className="overflow-x-auto rounded bg-stone-50 px-3 py-3">
              <CodonsView codons={encoded.value.codons} />
            </div>
            <p className="mt-3">
              {encoded.value.codons.length} {encoded.value.codons.length === 1 ? 'symbol' : 'symbols'},{' '}
              {encoded.value.digits.length} digits.{' '}
              {formula.ok ? (
                <>
                  <strong className="text-emerald-800">The string is well-formed.</strong> It reads: “
                  {readAloud(formula.value)}.”
                </>
              ) : (
                <>
                  <strong>The string isn't well-formed</strong>, and it has a number all the same. The
                  numbering doesn't care what the symbols are for.
                </>
              )}
            </p>
          </>
        )}

        {edited === 'number' && several && (
          <>
            <div className="overflow-x-auto rounded bg-stone-50 px-3 py-3">
              <CodonsView codons={decoded.value.codons} />
            </div>
            <p className="mt-3">
              There's a <span className="font-mono text-amber-700">{PUNCTUATION}</span> in this number,
              so it spells {decoded.value.lines.length} strings, one after another. That's how a whole
              derivation gets a number. The next box down is the place for those.
            </p>
          </>
        )}
      </div>
    </section>
  )
}

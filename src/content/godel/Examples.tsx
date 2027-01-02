import { CodonsView } from '../../components/sandboxes/godel/CodonsView'
import { QuineView } from '../../components/sandboxes/godel/QuinePanel'
import { inThrees } from '../../components/sandboxes/godel/shared'
import {
  arithmoquine,
  CODONS,
  derivationStrings,
  encode,
  encodeLines,
  exampleById,
  parseFormula,
  playAll,
  PUNCTUATION,
} from '../../systems/tnt'

/*
 * Worked examples for this guide. Every number here is computed by the
 * engine from the string beside it, so none of them can be mistyped.
 */

function Problem({ children }: { readonly children: string }) {
  return <p className="text-red-800">{children}</p>
}

/** The whole table: each symbol and its codon. */
export function CodonTable() {
  return (
    <div className="mt-5 rounded bg-stone-100 px-4 py-3 font-sans text-sm">
      <div
        role="list"
        className="grid grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-x-4 gap-y-1.5 font-mono"
      >
        {CODONS.map(({ symbol, codon, name }) => (
          <div role="listitem" key={codon} className="flex items-baseline gap-3" aria-label={`${name}: ${codon}`}>
            <span className="w-4 text-center text-base text-stone-900">{symbol}</span>
            <span className="text-sky-800">{codon}</span>
          </div>
        ))}
      </div>
      <div className="mt-2 text-stone-600">
        Plus <span className="font-mono text-amber-700">{PUNCTUATION}</span>, which stands for no symbol
        at all. It's punctuation, and it comes up further down.
      </div>
    </div>
  )
}

/** A string with its codons underneath. */
export function Codons({ of }: { readonly of: string }) {
  const encoded = encode(of)
  if (!encoded.ok) return <Problem>{encoded.error.message}</Problem>

  return (
    <div className="mt-5 overflow-x-auto rounded bg-stone-100 px-4 py-3">
      <CodonsView codons={encoded.value.codons} />
    </div>
  )
}

/** The Gödel number of a string, in threes. */
export function Num({ of }: { readonly of: string }) {
  const encoded = encode(of)
  if (!encoded.ok) return <span className="text-red-800">{encoded.error.message}</span>
  return <code>{inThrees(encoded.value.digits)}</code>
}

/** One of the engine's finished derivations, as its strings and then as the single number they make. */
export function DerivationAsNumber({ id }: { readonly id: string }) {
  const example = exampleById(id)
  if (!example) return <Problem>{`There is no derivation called "${id}".`}</Problem>

  const proof = playAll(example.moves)
  if (!proof.ok) return <Problem>{proof.error.message}</Problem>

  const encoded = encodeLines(derivationStrings(proof.value))
  if (!encoded.ok) return <Problem>{encoded.error.message}</Problem>

  return (
    <div className="mt-5 overflow-x-auto rounded bg-stone-100 px-4 py-3">
      <CodonsView codons={encoded.value.codons} />
      <div className="mt-3 font-sans text-sm text-stone-600">
        Read straight through, that's one number, {encoded.value.digits.length} digits long:
      </div>
      <div className="mt-1 font-mono text-sm break-all text-sky-800">{encoded.value.digits}</div>
    </div>
  )
}

/** A formula with the numeral for its own Gödel number put in for a. */
export function Quine({ of }: { readonly of: string }) {
  const parsed = parseFormula(of)
  if (!parsed.ok) return <Problem>{parsed.error.message}</Problem>

  const result = arithmoquine(parsed.value)
  if (!result.ok) return <Problem>{result.error}</Problem>

  return (
    <div className="mt-5 rounded bg-stone-100 px-4 py-3">
      <QuineView template={result.value.template} number={result.value.number} />
    </div>
  )
}

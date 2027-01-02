import { PProofView } from '../../components/sandboxes/c-p/PProofView'
import { applyCRule, parseCString, readC } from '../../systems/c-p/c'
import { analyze, parsePString, proofOf, readForm } from '../../systems/c-p/p'
import { parseTqString } from '../../systems/pq-tq/tq'

/*
 * Worked examples for this guide. Each one is computed by the engines rather
 * than typed in, so the prose can't drift out of step with the systems it's
 * describing.
 */

function Problem({ children }: { readonly children: string }) {
  return <span className="text-red-800">{children}</span>
}

/** The C rule applied to a tq string, shown as before and after. */
export function CRule({ from }: { readonly from: string }) {
  const parsed = parseTqString(from)
  if (!parsed.ok) return <Problem>{parsed.error.message}</Problem>

  const result = applyCRule(parsed.value)
  if (!result.ok) return <Problem>{result.error.message}</Problem>

  return (
    <span className="rule-example">
      <code>{parsed.value}</code> → <code>{result.value}</code>
    </span>
  )
}

/** What a string of either system says when runs of hyphens are read as numbers. */
export function Says({ of }: { readonly of: string }) {
  const asC = parseCString(of)
  if (asC.ok) {
    const reading = readC(asC.value)
    return reading ? <q>{reading}</q> : <Problem>{`${of} isn't well-formed.`}</Problem>
  }

  const asP = parsePString(of)
  if (!asP.ok) return <Problem>{asP.error.message}</Problem>

  const form = analyze(asP.value)
  if (!form.ok) return <Problem>{form.error.message}</Problem>

  return <q>{readForm(form.value)}</q>
}

/** A complete derivation of a P-system theorem, line by line. */
export function Derivation({ of }: { readonly of: string }) {
  const parsed = parsePString(of)
  if (!parsed.ok) return <Problem>{parsed.error.message}</Problem>

  const form = analyze(parsed.value)
  if (!form.ok) return <Problem>{form.error.message}</Problem>

  const proof = proofOf(form.value)
  if (!proof) return <Problem>{`${parsed.value} isn't a theorem, so it has no derivation.`}</Problem>

  return (
    <div className="mt-5 rounded bg-stone-100 px-4 py-3">
      <PProofView proof={proof} showMeaning={false} />
    </div>
  )
}

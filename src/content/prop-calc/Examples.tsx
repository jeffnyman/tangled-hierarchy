import { ProofView } from '../../components/sandboxes/prop-calc/ProofView'
import { TruthTableView } from '../../components/sandboxes/prop-calc/TruthTableView'
import { exampleById, format, parseFormula, playAll, truthTable } from '../../systems/prop-calc'

/*
 * Worked examples for this guide. The derivations are played through the
 * engine and the tables are computed by it, so neither can drift out of
 * step with the system being described.
 */

function Problem({ children }: { readonly children: string }) {
  return <p className="text-red-800">{children}</p>
}

/** One of the engine's finished derivations, line by line. */
export function Derivation({ id }: { readonly id: string }) {
  const example = exampleById(id)
  if (!example) return <Problem>{`There is no derivation called "${id}".`}</Problem>

  const proof = playAll(example.moves)
  if (!proof.ok) return <Problem>{proof.error.message}</Problem>

  return (
    <div className="mt-5 rounded bg-stone-100 px-3 py-3">
      <ProofView proof={proof.value} showWords={false} />
    </div>
  )
}

/** The truth table for a formula. */
export function Table({ of }: { readonly of: string }) {
  const parsed = parseFormula(of)
  if (!parsed.ok) return <Problem>{parsed.error.message}</Problem>

  return (
    <div className="mt-5 rounded bg-stone-100 px-4 py-3">
      <TruthTableView table={truthTable(parsed.value)} formula={format(parsed.value)} />
    </div>
  )
}

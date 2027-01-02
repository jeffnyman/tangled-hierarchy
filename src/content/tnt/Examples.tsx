import { ProofView } from '../../components/sandboxes/tnt/ProofView'
import { exampleById, format, parseFormula, play, playAll, readAloud, trapById } from '../../systems/tnt'

/*
 * Worked examples for this guide. Every derivation is played through the
 * proof checker, every refusal is the checker's own, and every reading is
 * produced from the formula. None of it is typed in by hand, so none of it
 * can drift out of step with the system being described.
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

/** A move the checker turns down, with what it says when it does. */
export function Refused({ id }: { readonly id: string }) {
  const trap = trapById(id)
  if (!trap) return <Problem>{`There is no trap called "${id}".`}</Problem>

  const proof = playAll(trap.moves)
  if (!proof.ok) return <Problem>{proof.error.message}</Problem>

  const attempt = play(proof.value, trap.move)

  return (
    <div className="mt-5 rounded bg-stone-100 px-3 py-3">
      <ProofView proof={proof.value} showWords={false} />
      <div className="mt-2 border-t border-stone-300 px-1 pt-2 font-sans text-sm leading-relaxed">
        <div className="text-stone-600">Try: {trap.attempt}</div>
        <div className="mt-1 text-red-800">
          <strong>Refused.</strong>{' '}
          {attempt.ok ? 'Except that it went through, which it should not have.' : attempt.error.message}
        </div>
      </div>
    </div>
  )
}

/** Some strings, each with how it reads as a statement about numbers. */
export function Readings({ of }: { readonly of: readonly string[] }) {
  return (
    <div role="list" className="mt-5 space-y-2 rounded bg-stone-100 px-4 py-3 font-sans text-sm leading-snug">
      {of.map((text) => {
        const parsed = parseFormula(text)
        return (
          <div role="listitem" key={text}>
            <div className="font-mono tracking-wider break-all text-stone-900">
              {parsed.ok ? format(parsed.value) : text}
            </div>
            <div className={parsed.ok ? 'text-stone-600' : 'text-red-800'}>
              {parsed.ok ? `“${readAloud(parsed.value)}”` : parsed.error.message}
            </div>
          </div>
        )
      })}
    </div>
  )
}

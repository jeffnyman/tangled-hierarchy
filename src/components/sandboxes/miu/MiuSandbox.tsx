import { useState } from 'react'
import {
  applicationsOf,
  childrenOf,
  grow,
  iCount,
  pathTo,
  rootOf,
  startDerivation,
  type DerivationNode,
  type DerivationTree,
  type RuleApplication,
} from '../../../systems/miu'
import { DerivationTreeView, type TreeItem } from '../../shared/DerivationTreeView'
import { describeICount, describeMove } from './describe'
import { MiuChallenge } from './MiuChallenge'

const DEFAULT_LENGTH_CAP = 64
const MIN_LENGTH_CAP = 8
const MAX_LENGTH_CAP = 512

export function MiuSandbox() {
  const [tree, setTree] = useState<DerivationTree>(() => startDerivation())
  const [currentId, setCurrentId] = useState(0)
  const [lengthCap, setLengthCap] = useState(DEFAULT_LENGTH_CAP)

  const root = rootOf(tree)
  const current = tree.nodes[currentId] ?? root
  const path = pathTo(current)
  const moves = applicationsOf(current.string)
  const count = iCount(current.string)

  function make(move: RuleApplication) {
    const grown = grow(tree, current, move)
    setTree(grown.tree)
    setCurrentId(grown.node.id)
  }

  function follow(derivation: readonly RuleApplication[]) {
    let grownTree = tree
    let node = rootOf(tree)
    for (const step of derivation) {
      const grown = grow(grownTree, node, step)
      grownTree = grown.tree
      node = grown.node
    }
    setTree(grownTree)
    setCurrentId(node.id)
  }

  function reset() {
    setTree(startDerivation())
    setCurrentId(0)
  }

  return (
    <div className="space-y-6 text-stone-900">
      <section aria-labelledby="miu-current" className="rounded-lg border border-stone-300 bg-white p-5">
        <div className="flex items-baseline justify-between gap-4">
          <h2 id="miu-current" className="text-sm font-semibold tracking-wide text-stone-500 uppercase">
            Your string
          </h2>
          <div className="flex gap-2 text-sm">
            <button
              type="button"
              onClick={() => current.parent && setCurrentId(current.parent.id)}
              disabled={!current.parent}
              className="rounded border border-stone-300 px-2.5 py-1 hover:bg-stone-100 disabled:opacity-40 disabled:hover:bg-transparent"
            >
              Back up a step
            </button>
            <button
              type="button"
              onClick={reset}
              className="rounded border border-stone-300 px-2.5 py-1 hover:bg-stone-100"
            >
              Start over
            </button>
          </div>
        </div>

        <p aria-live="polite" className="mt-3 font-mono text-3xl tracking-widest break-all">
          {current.string}
        </p>
        <p className="mt-2 text-sm text-stone-600">{describeICount(count)}</p>

        <h3 className="mt-5 text-sm font-semibold">What you can do from here</h3>
        <ul className="mt-2 space-y-1.5">
          {moves.map((move) => {
            const tooLong = move.result.length > lengthCap
            return (
              <li key={`${move.rule}-${'position' in move ? move.position : 'whole'}`}>
                <button
                  type="button"
                  onClick={() => make(move)}
                  disabled={tooLong}
                  className="w-full rounded border border-stone-300 px-3 py-2 text-left text-sm hover:border-sky-700 hover:bg-sky-50 disabled:opacity-50 disabled:hover:border-stone-300 disabled:hover:bg-transparent"
                >
                  <span className="font-semibold">Rule {move.rule}:</span> {describeMove(move)}
                  {tooLong ? (
                    <span className="mt-0.5 block text-xs text-stone-600">
                      That would make a string of {move.result.length} symbols, and the limit is{' '}
                      {lengthCap}.
                    </span>
                  ) : (
                    <span className="mt-0.5 block font-mono tracking-wider break-all text-stone-600">
                      → {move.result}
                    </span>
                  )}
                </button>
              </li>
            )
          })}
        </ul>

        <label className="mt-4 flex items-center gap-2 text-xs text-stone-600">
          Longest string allowed
          <input
            type="number"
            min={MIN_LENGTH_CAP}
            max={MAX_LENGTH_CAP}
            value={lengthCap}
            onChange={(event) => setLengthCap(clamp(event.target.valueAsNumber, lengthCap))}
            className="w-20 rounded border border-stone-300 px-2 py-1 font-mono"
          />
          symbols (rule 2 doubles things in a hurry)
        </label>
      </section>

      <section aria-labelledby="miu-derivation" className="rounded-lg border border-stone-300 bg-white p-5">
        <h2 id="miu-derivation" className="text-sm font-semibold tracking-wide text-stone-500 uppercase">
          How you got here
        </h2>
        <ol className="mt-3 space-y-1">
          {path.map((node, index) => (
            <li key={node.id}>
              <button
                type="button"
                onClick={() => setCurrentId(node.id)}
                aria-current={node.id === current.id ? 'step' : undefined}
                className="grid w-full grid-cols-[1.5rem_1fr] gap-x-2 rounded px-2 py-1 text-left text-sm hover:bg-stone-100 aria-[current=step]:bg-amber-100"
              >
                <span className="text-stone-400">{index + 1}.</span>
                <span>
                  <span className="font-mono tracking-wider break-all">{node.string}</span>
                  <span className="block text-xs text-stone-500">
                    {node.step ? `Rule ${node.step.rule}: ${describeMove(node.step)}` : 'The axiom'}
                    {' · '}
                    {describeICount(iCount(node.string))}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ol>

        <details className="mt-4">
          <summary className="cursor-pointer text-sm text-stone-600">
            Everything you've derived so far ({tree.nodes.length}{' '}
            {tree.nodes.length === 1 ? 'string' : 'strings'})
          </summary>
          <div className="mt-3 overflow-x-auto">
            <DerivationTreeView
              root={toTreeItem(tree, root)}
              currentId={current.id}
              onSelect={setCurrentId}
            />
          </div>
        </details>
      </section>

      <MiuChallenge onFollow={follow} />
    </div>
  )
}

function clamp(value: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback
  return Math.min(MAX_LENGTH_CAP, Math.max(MIN_LENGTH_CAP, Math.round(value)))
}

function toTreeItem(tree: DerivationTree, node: DerivationNode): TreeItem {
  return {
    id: node.id,
    label: node.string,
    note: node.step ? `rule ${node.step.rule}` : 'axiom',
    children: childrenOf(tree, node).map((child) => toTreeItem(tree, child)),
  }
}

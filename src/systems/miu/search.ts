import { applicationsOf, type RuleApplication } from './rules'
import { AXIOM, type MiuString } from './strings'

export interface SearchLimits {
  /** Strings longer than this are never explored. */
  readonly maxLength: number
  /** Derivations longer than this many steps are never explored. */
  readonly maxDepth: number
  /** The search stops once it has looked at this many distinct strings. */
  readonly maxStrings: number
}

export const DEFAULT_SEARCH_LIMITS: SearchLimits = {
  maxLength: 12,
  maxDepth: 12,
  maxStrings: 20_000,
}

export type SearchResult =
  | {
      readonly kind: 'found'
      /** The moves that lead from the axiom to the target, in order. */
      readonly derivation: readonly RuleApplication[]
      readonly explored: number
    }
  | {
      /**
       * Every string reachable inside the limits was checked, and the target
       * wasn't among them. This says nothing about what lies past the limits.
       */
      readonly kind: 'exhausted'
      readonly explored: number
    }
  | {
      /** The search ran out of budget before it ran out of strings. */
      readonly kind: 'gave-up'
      readonly explored: number
    }

/**
 * Looks for a derivation of `target` by trying every move from the axiom,
 * then every move from those results, and so on, shortest derivations first.
 *
 * This is working strictly inside the system. It can tell you "yes, and here's
 * how." It can never tell you "no." When the target isn't a theorem, all it
 * can do is stop looking.
 */
export function searchFor(
  target: MiuString,
  limits: SearchLimits = DEFAULT_SEARCH_LIMITS,
  axiom: MiuString = AXIOM,
): SearchResult {
  const { visited, outcome } = breadthFirst(limits, axiom, target)

  if (outcome !== 'found') return { kind: outcome, explored: visited.size }

  const derivation: RuleApplication[] = []
  let visit = visited.get(target)

  while (visit?.step) {
    derivation.unshift(visit.step)
    visit = visit.from === null ? undefined : visited.get(visit.from)
  }

  return { kind: 'found', derivation, explored: visited.size }
}

export interface Reachable {
  readonly strings: ReadonlySet<MiuString>
  /** False if the search ran out of budget before it ran out of strings. */
  readonly complete: boolean
}

/** Every theorem that can be derived without stepping outside the limits. */
export function reachableStrings(
  limits: SearchLimits = DEFAULT_SEARCH_LIMITS,
  axiom: MiuString = AXIOM,
): Reachable {
  const { visited, outcome } = breadthFirst(limits, axiom, null)
  return { strings: new Set(visited.keys()), complete: outcome === 'exhausted' }
}

interface Visit {
  readonly from: MiuString | null
  readonly step: RuleApplication | null
}

function breadthFirst(
  limits: SearchLimits,
  axiom: MiuString,
  target: MiuString | null,
): { visited: Map<MiuString, Visit>; outcome: SearchResult['kind'] } {
  const visited = new Map<MiuString, Visit>([[axiom, { from: null, step: null }]])

  if (target === axiom) return { visited, outcome: 'found' }

  let frontier: MiuString[] = [axiom]

  for (let depth = 0; depth < limits.maxDepth && frontier.length > 0; depth += 1) {
    const next: MiuString[] = []

    for (const string of frontier) {
      for (const step of applicationsOf(string)) {
        const { result } = step
        if (result.length > limits.maxLength || visited.has(result)) continue

        visited.set(result, { from: string, step })

        if (result === target) return { visited, outcome: 'found' }
        if (visited.size >= limits.maxStrings) return { visited, outcome: 'gave-up' }

        next.push(result)
      }
    }

    frontier = next
  }

  return { visited, outcome: 'exhausted' }
}

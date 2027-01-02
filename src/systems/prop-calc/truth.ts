import { format, type Formula } from './formula'

/**
 * The view from outside the system.
 *
 * Nothing in here derives anything. It reads ∧ as "and," ∨ as "or," ⊃ as
 * "if ... then," and ~ as "not," tries every way of making the atoms true
 * or false, and sees how the formula comes out. A formula that comes out
 * true every time is called a tautology.
 *
 * The theorems of the Propositional Calculus are exactly the tautologies.
 * That's a fact about the system, proved by reasoning about it, and it
 * turns a finite table into a decision procedure.
 */

/** The most atoms a formula can have and still get a verdict. The table doubles with each one. */
export const MAX_ATOMS = 12

export type Assignment = ReadonlyMap<string, boolean>

/** The different atoms in a formula, in the order P, Q, R, then P′, Q′, R′, and so on. */
export function atomsOf(formula: Formula): string[] {
  const found = new Map<string, number>()

  const visit = (part: Formula) => {
    if (part.kind === 'atom') {
      found.set(format(part), part.primes * 3 + 'PQR'.indexOf(part.letter))
    } else if (part.kind === 'not') {
      visit(part.operand)
    } else {
      visit(part.left)
      visit(part.right)
    }
  }

  visit(formula)
  return [...found.keys()].sort((a, b) => (found.get(a) ?? 0) - (found.get(b) ?? 0))
}

/** How a formula comes out when each atom is given as true or false. */
export function evaluate(formula: Formula, assignment: Assignment): boolean {
  switch (formula.kind) {
    case 'atom': {
      const value = assignment.get(format(formula))
      if (value === undefined) throw new RangeError(`No value was given for ${format(formula)}.`)
      return value
    }
    case 'not':
      return !evaluate(formula.operand, assignment)
    case 'and':
      return evaluate(formula.left, assignment) && evaluate(formula.right, assignment)
    case 'or':
      return evaluate(formula.left, assignment) || evaluate(formula.right, assignment)
    case 'implies':
      return !evaluate(formula.left, assignment) || evaluate(formula.right, assignment)
  }
}

export interface TruthRow {
  /** One value per atom, in the same order as the table's atoms. */
  readonly values: readonly boolean[]
  readonly result: boolean
}

export interface TruthTable {
  readonly atoms: readonly string[]
  /** Every combination, starting with all atoms true and ending with all false. */
  readonly rows: readonly TruthRow[]
}

export function truthTable(formula: Formula): TruthTable {
  const atoms = atomsOf(formula)
  if (atoms.length > MAX_ATOMS) {
    throw new RangeError(`A table for ${atoms.length} atoms would have too many rows.`)
  }

  const rows: TruthRow[] = []

  for (let row = 0; row < 2 ** atoms.length; row += 1) {
    const values = atoms.map((_, index) => ((row >> (atoms.length - 1 - index)) & 1) === 0)
    const assignment = new Map(atoms.map((name, index) => [name, values[index] ?? false]))
    rows.push({ values, result: evaluate(formula, assignment) })
  }

  return { atoms, rows }
}

export type Verdict =
  | { readonly kind: 'theorem'; readonly table: TruthTable }
  | {
      readonly kind: 'not-a-theorem'
      readonly table: TruthTable
      /** The first row where the formula comes out false. */
      readonly counterexample: TruthRow
    }
  | { readonly kind: 'too-many-atoms'; readonly atoms: number }

/** Decides whether a formula is a theorem, by checking whether it's a tautology. */
export function decide(formula: Formula): Verdict {
  const atoms = atomsOf(formula)
  if (atoms.length > MAX_ATOMS) return { kind: 'too-many-atoms', atoms: atoms.length }

  const table = truthTable(formula)
  const counterexample = table.rows.find((row) => !row.result)

  return counterexample
    ? { kind: 'not-a-theorem', table, counterexample }
    : { kind: 'theorem', table }
}

import type { TruthRow, TruthTable } from '../../../systems/prop-calc'

interface TruthTableViewProps {
  readonly table: TruthTable
  /** What to put at the top of the last column. */
  readonly formula: string
  /** A row to pick out, such as the one where the formula comes out false. */
  readonly highlight?: TruthRow
}

const mark = (value: boolean) => (value ? 'T' : 'F')

/** A truth table: one row for every way of making the atoms true or false. */
export function TruthTableView({ table, formula, highlight }: TruthTableViewProps) {
  return (
    <div className="overflow-x-auto">
      <table className="font-mono text-xs">
        <thead>
          <tr className="border-b border-stone-300 text-stone-600">
            {table.atoms.map((name) => (
              <th key={name} scope="col" className="px-2 py-1 font-normal">
                {name}
              </th>
            ))}
            <th scope="col" className="border-l border-stone-300 px-3 py-1 font-normal whitespace-nowrap">
              {formula}
            </th>
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row, index) => (
            <tr key={index} className={row === highlight ? 'bg-amber-100' : undefined}>
              {row.values.map((value, column) => (
                <td key={column} className="px-2 py-0.5 text-center text-stone-500">
                  {mark(value)}
                </td>
              ))}
              <td
                className={`border-l border-stone-300 px-3 py-0.5 text-center font-semibold ${row.result ? 'text-emerald-800' : 'text-red-800'}`}
              >
                {mark(row.result)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

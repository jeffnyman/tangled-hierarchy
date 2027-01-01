export interface TreeItem {
  readonly id: number
  readonly label: string
  /** A short note shown after the label, such as the rule that produced it. */
  readonly note?: string
  readonly children: readonly TreeItem[]
}

interface DerivationTreeViewProps {
  readonly root: TreeItem
  readonly currentId: number
  readonly onSelect: (id: number) => void
}

/** Everything derived so far, drawn as a branching outline you can click around in. */
export function DerivationTreeView({ root, currentId, onSelect }: DerivationTreeViewProps) {
  return (
    <ul className="text-sm">
      <Branch item={root} currentId={currentId} onSelect={onSelect} />
    </ul>
  )
}

interface BranchProps {
  readonly item: TreeItem
  readonly currentId: number
  readonly onSelect: (id: number) => void
}

function Branch({ item, currentId, onSelect }: BranchProps) {
  const isCurrent = item.id === currentId

  return (
    <li>
      <button
        type="button"
        onClick={() => onSelect(item.id)}
        aria-current={isCurrent ? 'true' : undefined}
        className="rounded px-1.5 py-0.5 text-left hover:bg-stone-100 aria-[current=true]:bg-amber-100"
      >
        <span className="font-mono tracking-wider break-all">{item.label}</span>
        {item.note && <span className="ml-2 text-xs text-stone-500">{item.note}</span>}
      </button>
      {item.children.length > 0 && (
        <ul className="ml-3 border-l border-stone-300 pl-3">
          {item.children.map((child) => (
            <Branch key={child.id} item={child} currentId={currentId} onSelect={onSelect} />
          ))}
        </ul>
      )}
    </li>
  )
}

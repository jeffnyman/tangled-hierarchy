import { useId, useLayoutEffect, useRef } from 'react'

export interface ToolbarSymbol {
  readonly symbol: string
  /** What a screen reader should call the button. */
  readonly name: string
}

interface FormulaInputProps {
  readonly label: string
  readonly value: string
  readonly onChange: (value: string) => void
  /** Turns keyboard shorthand into the system's own symbols, as the reader types. */
  readonly normalize: (text: string) => string
  /** The symbols to offer as buttons. */
  readonly symbols: readonly ToolbarSymbol[]
  /** A line under the box saying what shorthand is understood. */
  readonly hint?: string
  readonly maxLength?: number
}

/**
 * A text box for formulas, with a button for every symbol that's hard to
 * type and shorthand that's converted on the fly.
 *
 * Either way of entering a symbol puts it where the cursor is, and leaves
 * the cursor right after it.
 */
export function FormulaInput({
  label,
  value,
  onChange,
  normalize,
  symbols,
  hint,
  maxLength = 120,
}: FormulaInputProps) {
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const caret = useRef<number | null>(null)

  // Converting shorthand changes the text under the cursor, and the browser
  // would otherwise send the cursor to the end of the box.
  useLayoutEffect(() => {
    if (caret.current !== null && input.current) {
      input.current.setSelectionRange(caret.current, caret.current)
      caret.current = null
    }
  })

  function update(raw: string, cursor: number) {
    const before = normalize(raw.slice(0, cursor))
    const after = normalize(raw.slice(cursor))
    const next = (before + after).slice(0, maxLength)
    caret.current = Math.min(before.length, next.length)
    onChange(next)
  }

  function insert(symbol: string) {
    const box = input.current
    const start = box?.selectionStart ?? value.length
    const end = box?.selectionEnd ?? value.length
    update(value.slice(0, start) + symbol + value.slice(end), start + symbol.length)
    box?.focus()
  }

  return (
    <div>
      <label htmlFor={id} className="block text-sm">
        {label}
      </label>
      <input
        id={id}
        ref={input}
        type="text"
        value={value}
        onChange={(event) =>
          update(event.target.value, event.target.selectionStart ?? event.target.value.length)
        }
        spellCheck={false}
        autoCapitalize="none"
        autoCorrect="off"
        autoComplete="off"
        className="mt-1 block w-full rounded border border-stone-300 px-3 py-2 font-mono text-lg tracking-wider"
      />
      <div role="group" aria-label="Insert a symbol" className="mt-1.5 flex flex-wrap gap-1">
        {symbols.map(({ symbol, name }) => (
          <button
            key={symbol}
            type="button"
            aria-label={name}
            onClick={() => insert(symbol)}
            className="min-w-8 rounded border border-stone-300 px-2 py-1 font-mono text-sm hover:bg-stone-100"
          >
            {symbol}
          </button>
        ))}
      </div>
      {hint && <p className="mt-1.5 text-xs text-stone-600">{hint}</p>}
    </div>
  )
}

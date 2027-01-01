import { readToken, type Interpretation } from '../../../systems/pq-tq/core/interpretation'
import type { Token } from '../../../systems/pq-tq/core/system'

interface HyphenStringViewProps {
  readonly tokens: readonly Token[]
  /** When set, each chunk of the string gets what it's read as written underneath it. */
  readonly interpretation: Interpretation | null
  readonly size?: 'normal' | 'large'
}

/**
 * A string of the pq-system or tq-system, drawn chunk by chunk.
 *
 * With an interpretation switched on, every run of hyphens and every letter
 * shows what it's being read as, right below the symbols themselves. The
 * symbols never change. Only the reading does.
 */
export function HyphenStringView({ tokens, interpretation, size = 'normal' }: HyphenStringViewProps) {
  const symbolSize = size === 'large' ? 'text-2xl' : 'text-base'

  return (
    <span className="inline-flex flex-wrap items-start gap-x-1.5 gap-y-2 align-top">
      {tokens.map((token, index) => (
        <span key={index} className="inline-flex flex-col items-center">
          <span
            className={`font-mono tracking-widest ${symbolSize} ${interpretation ? letterColor(token) : 'text-stone-900'}`}
          >
            {token.kind === 'hyphens' ? '-'.repeat(token.count) : token.kind}
          </span>
          {interpretation && (
            <span
              className={`text-xs whitespace-nowrap ${token.kind === 'hyphens' ? 'text-stone-500' : letterColor(token)}`}
            >
              {token.kind === 'hyphens'
                ? interpretation.hyphensLabel(token.count)
                : readToken(token, interpretation)}
            </span>
          )}
        </span>
      ))}
    </span>
  )
}

function letterColor(token: Token): string {
  if (token.kind === 'hyphens') return 'text-stone-900'
  return token.kind === 'q' ? 'text-rose-800' : 'text-sky-800'
}

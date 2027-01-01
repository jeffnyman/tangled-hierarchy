import {
  readToken,
  tokenize,
  type Interpretation,
  type PqString,
  type Token,
} from '../../../systems/pq-tq/pq'

interface PqStringViewProps {
  readonly string: PqString
  /** When set, each chunk of the string gets what it's read as written underneath it. */
  readonly interpretation: Interpretation | null
  readonly size?: 'normal' | 'large'
}

/**
 * A pq string, drawn chunk by chunk.
 *
 * With an interpretation switched on, every run of hyphens and every p and q
 * shows what it's being read as, right below the symbols themselves. The
 * symbols never change. Only the reading does.
 */
export function PqStringView({ string, interpretation, size = 'normal' }: PqStringViewProps) {
  const symbolSize = size === 'large' ? 'text-2xl' : 'text-base'

  return (
    <span className="inline-flex flex-wrap items-start gap-x-1.5 gap-y-2 align-top">
      {tokenize(string).map((token, index) => (
        <span key={index} className="inline-flex flex-col items-center">
          <span className={`font-mono tracking-widest ${symbolSize} ${symbolColor(token, interpretation)}`}>
            {symbolsOf(token)}
          </span>
          {interpretation && (
            <span className={`text-xs whitespace-nowrap ${readingColor(token)}`}>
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

function symbolsOf(token: Token): string {
  return token.kind === 'hyphens' ? '-'.repeat(token.count) : token.kind
}

function symbolColor(token: Token, interpretation: Interpretation | null): string {
  if (!interpretation || token.kind === 'hyphens') return 'text-stone-900'
  return token.kind === 'p' ? 'text-sky-800' : 'text-rose-800'
}

function readingColor(token: Token): string {
  if (token.kind === 'hyphens') return 'text-stone-500'
  return token.kind === 'p' ? 'text-sky-800' : 'text-rose-800'
}

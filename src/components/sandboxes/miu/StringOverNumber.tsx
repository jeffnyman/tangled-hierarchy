import { toNumber, type MiuString } from '../../../systems/miu'

interface StringOverNumberProps {
  readonly string: MiuString
  readonly size?: 'normal' | 'large'
}

/**
 * An MIU string with the number it spells written underneath, each digit
 * directly below the symbol it stands for.
 */
export function StringOverNumber({ string, size = 'normal' }: StringOverNumberProps) {
  const digits = toNumber(string).toString().padStart(string.length, '0')
  const text = size === 'large' ? 'text-2xl' : 'text-base'

  return (
    <span
      className="inline-flex flex-wrap gap-y-2 font-mono"
      aria-label={`${string}, which is the number ${toNumber(string)}`}
    >
      {[...string].map((symbol, index) => (
        <span key={index} aria-hidden="true" className={`inline-flex w-[1.1em] flex-col items-center ${text}`}>
          <span className="text-stone-900">{symbol}</span>
          <span className="text-sky-800">{digits[index]}</span>
        </span>
      ))}
    </span>
  )
}

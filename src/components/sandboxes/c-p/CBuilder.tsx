import { applyCRule, C_RULE_PATTERN, C_RULE_SUMMARY, readC } from '../../../systems/c-p/c'
import { interpretationById, tqSystem, type TqString } from '../../../systems/pq-tq/tq'
import { HyphenBuilder } from '../pq-tq/HyphenBuilder'

interface CBuilderProps {
  readonly showMeaning: boolean
}

/**
 * The tq-system's builder, with the C rule waiting underneath it. Every tq
 * theorem you make is offered to the rule, which either takes it or says
 * why it won't.
 */
export function CBuilder({ showMeaning }: CBuilderProps) {
  return (
    <HyphenBuilder
      system={tqSystem}
      interpretation={showMeaning ? interpretationById('multiplication') : null}
      heading="Make a tq theorem, then apply the C rule"
      footer={(current) => <CRuleResult from={current} showMeaning={showMeaning} />}
    />
  )
}

function CRuleResult({ from, showMeaning }: { readonly from: TqString; readonly showMeaning: boolean }) {
  const result = applyCRule(from)

  return (
    <div className="mt-5 rounded border border-stone-200 bg-stone-50 p-4">
      <h3 className="text-sm font-semibold">The C rule</h3>
      <p className="mt-1 text-sm">
        <span className="font-mono tracking-wider">{C_RULE_PATTERN}</span>
        <span className="block text-xs text-stone-600">{C_RULE_SUMMARY}</span>
      </p>

      <div aria-live="polite" className="mt-3 text-sm">
        {result.ok ? (
          <>
            <p>Applied to the theorem above, it gives you:</p>
            <p className="mt-1 overflow-x-auto font-mono text-2xl tracking-widest">{result.value}</p>
            {showMeaning && <p className="text-xs text-stone-500">“{readC(result.value)}”</p>}
          </>
        ) : (
          <p className="text-stone-700">
            <strong>It doesn't apply to the theorem above.</strong> {result.error.message}
          </p>
        )}
      </div>
    </div>
  )
}

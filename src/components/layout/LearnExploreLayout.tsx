import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'

interface LearnExploreLayoutProps {
  /** The explanation. Reads top to bottom like an article. */
  readonly learn: ReactNode
  /** The sandbox. Stays in view on wide screens while the explanation scrolls. */
  readonly explore: ReactNode
}

type View = 'learn' | 'explore'

const VIEWS: readonly { readonly view: View; readonly label: string }[] = [
  { view: 'learn', label: 'Learn' },
  { view: 'explore', label: 'Explore' },
]

/**
 * Puts an explanation and its sandbox side by side on wide screens.
 *
 * On narrow screens there's no room for both, so a switch pinned to the top
 * flips between them. Both stay mounted the whole time, which means the
 * sandbox keeps its state while you read, and each side remembers how far
 * down you'd scrolled when you come back to it.
 */
export function LearnExploreLayout({ learn, explore }: LearnExploreLayoutProps) {
  const [view, setView] = useState<View>('learn')
  const scrollPositions = useRef<Record<View, number>>({ learn: 0, explore: 0 })

  function switchTo(next: View) {
    if (next === view) return
    scrollPositions.current[view] = window.scrollY
    setView(next)
  }

  useLayoutEffect(() => {
    window.scrollTo(0, scrollPositions.current[view])
  }, [view])

  return (
    <>
      <div
        role="group"
        aria-label="Switch between the explanation and the sandbox"
        className="sticky top-0 z-10 grid grid-cols-2 border-b border-stone-200 bg-white lg:hidden"
      >
        {VIEWS.map((option) => (
          <button
            key={option.view}
            type="button"
            onClick={() => switchTo(option.view)}
            aria-pressed={view === option.view}
            className="border-b-2 border-transparent py-3 text-sm font-semibold text-stone-500 aria-pressed:border-stone-900 aria-pressed:text-stone-900"
          >
            {option.label}
          </button>
        ))}
      </div>

      <div className="mx-auto grid max-w-7xl gap-10 px-6 py-10 lg:grid-cols-2 lg:gap-12">
        <article className={`guide min-w-0 ${view === 'learn' ? '' : 'max-lg:hidden'}`}>{learn}</article>
        <aside
          aria-label="Sandbox"
          className={`min-w-0 lg:sticky lg:top-6 lg:max-h-[calc(100vh-3rem)] lg:self-start lg:overflow-y-auto ${view === 'explore' ? '' : 'max-lg:hidden'}`}
        >
          {explore}
        </aside>
      </div>
    </>
  )
}

import type { ReactNode } from 'react'

interface LearnExploreLayoutProps {
  /** The explanation. Reads top to bottom like an article. */
  readonly learn: ReactNode
  /** The sandbox. Stays in view on wide screens while the explanation scrolls. */
  readonly explore: ReactNode
}

export function LearnExploreLayout({ learn, explore }: LearnExploreLayoutProps) {
  return (
    <div className="mx-auto grid max-w-7xl gap-10 px-6 py-10 lg:grid-cols-2 lg:gap-12">
      <article className="guide min-w-0">{learn}</article>
      <aside
        aria-label="Sandbox"
        className="min-w-0 lg:sticky lg:top-6 lg:max-h-[calc(100vh-3rem)] lg:self-start lg:overflow-y-auto"
      >
        {explore}
      </aside>
    </div>
  )
}

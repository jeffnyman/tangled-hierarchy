import { neighborsOf, type SystemPage } from '../../pages'

interface PageTurnerProps {
  readonly page: SystemPage
}

/** Links to the systems on either side of this one, at the foot of its guide. */
export function PageTurner({ page }: PageTurnerProps) {
  const { previous, next } = neighborsOf(page)

  return (
    <nav
      aria-label="Previous and next systems"
      className="mt-12 grid gap-4 border-t border-stone-300 pt-6 font-sans text-base sm:grid-cols-2"
    >
      {previous ? (
        <div>
          <span className="block text-xs tracking-wide text-stone-500 uppercase">← Previous</span>
          <a href={`#${previous.path}`}>{previous.title}</a>
        </div>
      ) : (
        <span />
      )}
      {next ? (
        <div className="sm:text-right">
          <span className="block text-xs tracking-wide text-stone-500 uppercase">Next →</span>
          <a href={`#${next.path}`}>{next.title}</a>
        </div>
      ) : (
        <p className="text-sm text-stone-600 sm:text-right">
          That's everything so far. More systems are on the way.
        </p>
      )}
    </nav>
  )
}

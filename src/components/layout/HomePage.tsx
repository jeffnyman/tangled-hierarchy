import { PAGES } from '../../pages'

export function HomePage() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-16 font-serif text-stone-900">
      <h1 className="text-4xl font-semibold tracking-tight">GEB Interactive Lab</h1>
      <p className="mt-6 text-lg leading-relaxed text-stone-700">
        A place to play with the formal systems from Douglas Hofstadter's{' '}
        <cite>Gödel, Escher, Bach</cite>, and to understand why they matter.
      </p>

      <h2 className="mt-12 text-2xl font-semibold tracking-tight">Start Here</h2>
      <p className="mt-3 leading-relaxed text-stone-700">
        The systems build on each other, so they're best taken in order.
      </p>
      <ol className="mt-6 space-y-5">
        {PAGES.map((page, index) => (
          <li key={page.path} className="grid grid-cols-[2rem_1fr]">
            <span className="text-lg text-stone-400">{index + 1}.</span>
            <div>
              <a href={`#${page.path}`} className="text-lg font-semibold text-sky-800 underline">
                {page.title}
              </a>
              <p className="mt-1 leading-relaxed text-stone-700">{page.blurb}</p>
            </div>
          </li>
        ))}
      </ol>
      <p className="mt-6 leading-relaxed text-stone-700">More systems are on the way.</p>

      <p className="mt-16 text-sm text-stone-500">
        This is an independent companion to the book. It isn't affiliated with or endorsed by the
        author or the publisher.
      </p>
    </main>
  )
}

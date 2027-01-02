export function HomePage() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-16 font-serif text-stone-900">
      <h1 className="text-4xl font-semibold tracking-tight">GEB Interactive Lab</h1>
      <p className="mt-6 text-lg leading-relaxed text-stone-700">
        A place to play with the formal systems from Douglas Hofstadter's{' '}
        <cite>Gödel, Escher, Bach</cite>, and to understand why they matter.
      </p>

      <h2 className="mt-12 text-2xl font-semibold tracking-tight">Start Here</h2>
      <ul className="mt-4 space-y-4">
        <li>
          <a href="#/miu" className="text-lg font-semibold text-sky-800 underline">
            The MIU-system
          </a>
          <p className="mt-1 leading-relaxed text-stone-700">
            Three symbols, four rules, and one puzzle that can't be solved by following the rules.
          </p>
        </li>
        <li>
          <a href="#/pq" className="text-lg font-semibold text-sky-800 underline">
            The pq-system
          </a>
          <p className="mt-1 leading-relaxed text-stone-700">
            Three more symbols that mean nothing at all, right up until you can't help reading them.
          </p>
        </li>
        <li>
          <a href="#/tq" className="text-lg font-semibold text-sky-800 underline">
            The tq-system
          </a>
          <p className="mt-1 leading-relaxed text-stone-700">
            Change one small thing about the pq-system's rule, and addition turns into multiplication.
          </p>
        </li>
        <li>
          <a href="#/c-p" className="text-lg font-semibold text-sky-800 underline">
            The C-system and P-system
          </a>
          <p className="mt-1 leading-relaxed text-stone-700">
            Composite numbers are easy to capture. The primes are what's left over, and what's left
            over turns out to be a much harder thing to get hold of.
          </p>
        </li>
        <li>
          <a href="#/prop-calc" className="text-lg font-semibold text-sky-800 underline">
            The Propositional Calculus
          </a>
          <p className="mt-1 leading-relaxed text-stone-700">
            A system with no axioms at all, where every theorem starts with "what if," and a
            contradiction lets you prove anything.
          </p>
        </li>
        <li>
          <a href="#/miu-numbers" className="text-lg font-semibold text-sky-800 underline">
            The MIU-system, in numbers
          </a>
          <p className="mt-1 leading-relaxed text-stone-700">
            The same four rules, rewritten as arithmetic. It looks like a costume change, and it's
            the idea everything after it depends on.
          </p>
        </li>
      </ul>
      <p className="mt-6 leading-relaxed text-stone-700">More systems are on the way.</p>

      <p className="mt-16 text-sm text-stone-500">
        This is an independent companion to the book. It isn't affiliated with or endorsed by the
        author or the publisher.
      </p>
    </main>
  )
}

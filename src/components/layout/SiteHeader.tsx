interface SiteHeaderProps {
  readonly path: string
}

const LINKS = [
  { path: '/miu', label: 'MIU-system' },
  { path: '/pq', label: 'pq-system' },
  { path: '/tq', label: 'tq-system' },
  { path: '/c-p', label: 'C- and P-systems' },
  { path: '/prop-calc', label: 'Propositional Calculus' },
  { path: '/miu-numbers', label: 'MIU in numbers' },
] as const

export function SiteHeader({ path }: SiteHeaderProps) {
  return (
    <header className="border-b border-stone-200 bg-white">
      <div className="mx-auto flex max-w-7xl flex-wrap items-baseline gap-x-8 gap-y-2 px-6 py-4">
        <a href="#/" className="font-serif text-xl font-semibold tracking-tight text-stone-900">
          GEB Interactive Lab
        </a>
        <nav aria-label="Systems" className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
          {LINKS.map((link) => (
            <a
              key={link.path}
              href={`#${link.path}`}
              aria-current={path === link.path ? 'page' : undefined}
              className="text-stone-600 hover:text-stone-900 aria-[current=page]:font-semibold aria-[current=page]:text-stone-900"
            >
              {link.label}
            </a>
          ))}
        </nav>
      </div>
    </header>
  )
}

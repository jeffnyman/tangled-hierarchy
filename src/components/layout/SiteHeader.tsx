import { useEffect, useRef, useState } from 'react'
import { pageAt, PAGES } from '../../pages'

interface SiteHeaderProps {
  readonly path: string
}

/**
 * The bar across the top: the lab's name, which system you're on, and a
 * contents menu listing every system in reading order.
 *
 * The menu is a button rather than a row of links, because the row ran out
 * of room long before the list of systems ran out.
 */
export function SiteHeader({ path }: SiteHeaderProps) {
  const [open, setOpen] = useState(false)
  const menu = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const current = pageAt(path)

  useEffect(() => {
    if (!open) return

    function onPointerDown(event: PointerEvent) {
      if (!menu.current?.contains(event.target as Node)) setOpen(false)
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      setOpen(false)
      button.current?.focus()
    }

    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  return (
    <header className="border-b border-stone-200 bg-white">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-6 py-3">
        <a href="#/" className="font-serif text-xl font-semibold tracking-tight text-stone-900">
          GEB Interactive Lab
        </a>

        {current && (
          <p className="ml-auto min-w-0 truncate text-sm text-stone-600 max-sm:hidden">
            {current.title}
          </p>
        )}

        <div ref={menu} className="relative">
          <button
            ref={button}
            type="button"
            onClick={() => setOpen(!open)}
            aria-expanded={open}
            aria-controls="contents-menu"
            className="flex items-center gap-2 rounded border border-stone-300 px-3 py-1.5 text-sm text-stone-700 hover:bg-stone-100"
          >
            Contents
            <svg
              aria-hidden="true"
              viewBox="0 0 12 8"
              className={`h-2 w-3 fill-none stroke-current stroke-2 transition-transform ${open ? 'rotate-180' : ''}`}
            >
              <path d="M1 1.5 6 6.5 11 1.5" />
            </svg>
          </button>

          <nav
            id="contents-menu"
            aria-label="Contents"
            hidden={!open}
            className="absolute right-0 z-20 mt-2 max-h-[75vh] w-[min(22rem,calc(100vw-3rem))] overflow-y-auto rounded-lg border border-stone-300 bg-white py-2 shadow-lg"
          >
            <ol>
              {PAGES.map((page, index) => (
                <li key={page.path}>
                  <a
                    href={`#${page.path}`}
                    onClick={() => setOpen(false)}
                    aria-current={page.path === path ? 'page' : undefined}
                    className="grid grid-cols-[1.75rem_1fr] gap-x-1 px-4 py-2 text-sm text-stone-700 hover:bg-stone-100 aria-[current=page]:bg-amber-100 aria-[current=page]:font-semibold aria-[current=page]:text-stone-900"
                  >
                    <span className="text-stone-400">{index + 1}.</span>
                    {page.title}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        </div>
      </div>
    </header>
  )
}

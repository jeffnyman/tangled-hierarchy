import { Suspense } from 'react'
import { HomePage } from './components/layout/HomePage'
import { LearnExploreLayout } from './components/layout/LearnExploreLayout'
import { PageTurner } from './components/layout/PageTurner'
import { SiteHeader } from './components/layout/SiteHeader'
import { pageAt } from './pages'
import { useHashPath } from './router'

export function App() {
  const path = useHashPath()

  return (
    <div className="min-h-screen bg-stone-50">
      <SiteHeader path={path} />
      <Page path={path} />
    </div>
  )
}

function Page({ path }: { path: string }) {
  if (path === '/') return <HomePage />

  const page = pageAt(path)

  if (!page) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-16 font-serif text-stone-900">
        <h1 className="text-3xl font-semibold">Nothing Here</h1>
        <p className="mt-4 text-lg text-stone-700">
          That page doesn't exist. <a href="#/" className="text-sky-800 underline">Head back to the start</a>.
        </p>
      </main>
    )
  }

  // Each page gets its own key so that moving between systems starts the next
  // one fresh, rather than carrying one sandbox's state over into another's.
  return (
    <LearnExploreLayout
      key={page.path}
      learn={
        <Suspense fallback={<Loading />}>
          <page.Guide />
          <PageTurner page={page} />
        </Suspense>
      }
      explore={
        <Suspense fallback={<Loading />}>
          <page.Sandbox />
        </Suspense>
      }
    />
  )
}

/** Shown for the moment it takes a page's guide or sandbox to arrive. */
function Loading() {
  return <p className="font-sans text-sm text-stone-500">Loading…</p>
}

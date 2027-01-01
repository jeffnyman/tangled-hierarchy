import { HomePage } from './components/layout/HomePage'
import { LearnExploreLayout } from './components/layout/LearnExploreLayout'
import { SiteHeader } from './components/layout/SiteHeader'
import { MiuSandbox } from './components/sandboxes/miu/MiuSandbox'
import { PqSandbox } from './components/sandboxes/pq-tq/PqSandbox'
import MiuGuide from './content/miu/guide.mdx'
import PqGuide from './content/pq/guide.mdx'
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
  switch (path) {
    case '/':
      return <HomePage />
    case '/miu':
      return <LearnExploreLayout learn={<MiuGuide />} explore={<MiuSandbox />} />
    case '/pq':
      return <LearnExploreLayout learn={<PqGuide />} explore={<PqSandbox />} />
    default:
      return (
        <main className="mx-auto max-w-2xl px-6 py-16 font-serif text-stone-900">
          <h1 className="text-3xl font-semibold">Nothing Here</h1>
          <p className="mt-4 text-lg text-stone-700">
            That page doesn't exist. <a href="#/" className="text-sky-800 underline">Head back to the start</a>.
          </p>
        </main>
      )
  }
}

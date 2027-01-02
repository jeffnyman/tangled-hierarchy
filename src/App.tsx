import { HomePage } from './components/layout/HomePage'
import { LearnExploreLayout } from './components/layout/LearnExploreLayout'
import { SiteHeader } from './components/layout/SiteHeader'
import { CpSandbox } from './components/sandboxes/c-p/CpSandbox'
import { MiuNumbersSandbox } from './components/sandboxes/miu/MiuNumbersSandbox'
import { MiuSandbox } from './components/sandboxes/miu/MiuSandbox'
import { PropCalcSandbox } from './components/sandboxes/prop-calc/PropCalcSandbox'
import { PqSandbox } from './components/sandboxes/pq-tq/PqSandbox'
import { TqSandbox } from './components/sandboxes/pq-tq/TqSandbox'
import CpGuide from './content/c-p/guide.mdx'
import MiuNumbersGuide from './content/miu-numbers/guide.mdx'
import MiuGuide from './content/miu/guide.mdx'
import PropCalcGuide from './content/prop-calc/guide.mdx'
import PqGuide from './content/pq/guide.mdx'
import TqGuide from './content/tq/guide.mdx'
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

// Each page gets its own key so that moving between systems starts the next
// one fresh, rather than carrying one sandbox's state over into another's.
function Page({ path }: { path: string }) {
  switch (path) {
    case '/':
      return <HomePage />
    case '/miu':
      return <LearnExploreLayout key="miu" learn={<MiuGuide />} explore={<MiuSandbox />} />
    case '/pq':
      return <LearnExploreLayout key="pq" learn={<PqGuide />} explore={<PqSandbox />} />
    case '/tq':
      return <LearnExploreLayout key="tq" learn={<TqGuide />} explore={<TqSandbox />} />
    case '/c-p':
      return <LearnExploreLayout key="c-p" learn={<CpGuide />} explore={<CpSandbox />} />
    case '/prop-calc':
      return (
        <LearnExploreLayout key="prop-calc" learn={<PropCalcGuide />} explore={<PropCalcSandbox />} />
      )
    case '/miu-numbers':
      return (
        <LearnExploreLayout
          key="miu-numbers"
          learn={<MiuNumbersGuide />}
          explore={<MiuNumbersSandbox />}
        />
      )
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

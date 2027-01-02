import { lazy, type ComponentType } from 'react'

/*
 * Each guide and each sandbox is fetched the first time its page is opened,
 * so that visiting one system doesn't mean downloading all of them.
 */
const GodelSandbox = lazy(() => import('./components/sandboxes/godel/GodelSandbox').then((module) => ({ default: module.GodelSandbox })))
const TntSandbox = lazy(() => import('./components/sandboxes/tnt/TntSandbox').then((module) => ({ default: module.TntSandbox })))
const BloopFloopSandbox = lazy(() => import('./components/sandboxes/bloop-floop/BloopFloopSandbox').then((module) => ({ default: module.BloopFloopSandbox })))
const CpSandbox = lazy(() => import('./components/sandboxes/c-p/CpSandbox').then((module) => ({ default: module.CpSandbox })))
const MiuNumbersSandbox = lazy(() => import('./components/sandboxes/miu/MiuNumbersSandbox').then((module) => ({ default: module.MiuNumbersSandbox })))
const MiuSandbox = lazy(() => import('./components/sandboxes/miu/MiuSandbox').then((module) => ({ default: module.MiuSandbox })))
const PropCalcSandbox = lazy(() => import('./components/sandboxes/prop-calc/PropCalcSandbox').then((module) => ({ default: module.PropCalcSandbox })))
const PqSandbox = lazy(() => import('./components/sandboxes/pq-tq/PqSandbox').then((module) => ({ default: module.PqSandbox })))
const TqSandbox = lazy(() => import('./components/sandboxes/pq-tq/TqSandbox').then((module) => ({ default: module.TqSandbox })))
const GodelGuide = lazy(() => import('./content/godel/guide.mdx'))
const TntGuide = lazy(() => import('./content/tnt/guide.mdx'))
const BloopFloopGuide = lazy(() => import('./content/bloop-floop/guide.mdx'))
const CpGuide = lazy(() => import('./content/c-p/guide.mdx'))
const MiuNumbersGuide = lazy(() => import('./content/miu-numbers/guide.mdx'))
const MiuGuide = lazy(() => import('./content/miu/guide.mdx'))
const PropCalcGuide = lazy(() => import('./content/prop-calc/guide.mdx'))
const PqGuide = lazy(() => import('./content/pq/guide.mdx'))
const TqGuide = lazy(() => import('./content/tq/guide.mdx'))

export interface SystemPage {
  /** Where the page lives, as the part of the URL after the #. */
  readonly path: string
  readonly title: string
  /** A sentence or two for the home page and the contents menu. */
  readonly blurb: string
  readonly Guide: ComponentType
  readonly Sandbox: ComponentType
}

/**
 * Every system in the lab, in the order they're meant to be read.
 *
 * This is the one place a page is declared. The routes, the contents menu,
 * the home page, and the links from each page to its neighbors all come
 * from this list, so adding a system means adding an entry here.
 */
export const PAGES: readonly SystemPage[] = [
  {
    path: '/miu',
    title: 'The MIU-system',
    blurb: "Three symbols, four rules, and one puzzle that can't be solved by following the rules.",
    Guide: MiuGuide,
    Sandbox: MiuSandbox,
  },
  {
    path: '/pq',
    title: 'The pq-system',
    blurb: "Three more symbols that mean nothing at all, right up until you can't help reading them.",
    Guide: PqGuide,
    Sandbox: PqSandbox,
  },
  {
    path: '/tq',
    title: 'The tq-system',
    blurb: "Change one small thing about the pq-system's rule, and addition turns into multiplication.",
    Guide: TqGuide,
    Sandbox: TqSandbox,
  },
  {
    path: '/c-p',
    title: 'The C-system and P-system',
    blurb:
      "Composite numbers are easy to capture. The primes are what's left over, and what's left over turns out to be a much harder thing to get hold of.",
    Guide: CpGuide,
    Sandbox: CpSandbox,
  },
  {
    path: '/prop-calc',
    title: 'The Propositional Calculus',
    blurb:
      'A system with no axioms at all, where every theorem starts with "what if," and a contradiction lets you prove anything.',
    Guide: PropCalcGuide,
    Sandbox: PropCalcSandbox,
  },
  {
    path: '/miu-numbers',
    title: 'The MIU-system, in numbers',
    blurb:
      "The same four rules, rewritten as arithmetic. It looks like a costume change, and it's the idea everything after it depends on.",
    Guide: MiuNumbersGuide,
    Sandbox: MiuNumbersSandbox,
  },
  {
    path: '/bloop-floop',
    title: 'BlooP and FlooP',
    blurb:
      "Two small programming languages that differ by a single kind of loop. One always finishes. The other can do more, and can't promise you anything.",
    Guide: BloopFloopGuide,
    Sandbox: BloopFloopSandbox,
  },
  {
    path: '/tnt',
    title: 'Typographical Number Theory',
    blurb:
      'One system that can state anything about the whole numbers, and reason about it. Five axioms, a handful of rules, and some fine print about variables.',
    Guide: TntGuide,
    Sandbox: TntSandbox,
  },
  {
    path: '/godel',
    title: 'Gödel Numbering',
    blurb:
      "Every string of TNT is a number, and TNT is a system for talking about numbers. Follow that far enough and you get a sentence that says it can't be proved.",
    Guide: GodelGuide,
    Sandbox: GodelSandbox,
  },
]

export function pageAt(path: string): SystemPage | undefined {
  return PAGES.find((page) => page.path === path)
}

/** The pages on either side of one in the reading order. */
export function neighborsOf(page: SystemPage): {
  readonly previous: SystemPage | undefined
  readonly next: SystemPage | undefined
} {
  const index = PAGES.indexOf(page)
  return { previous: PAGES[index - 1], next: PAGES[index + 1] }
}

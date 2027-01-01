import { useSyncExternalStore } from 'react'

function subscribe(onChange: () => void): () => void {
  window.addEventListener('hashchange', onChange)
  return () => window.removeEventListener('hashchange', onChange)
}

function currentPath(): string {
  const path = window.location.hash.replace(/^#/, '')
  return path === '' ? '/' : path
}

/**
 * The current route, read from the part of the URL after the #.
 *
 * GitHub Pages can't route arbitrary paths to the app, so everything after
 * the # is ours to use and a refresh always lands back on the same page.
 */
export function useHashPath(): string {
  return useSyncExternalStore(subscribe, currentPath)
}

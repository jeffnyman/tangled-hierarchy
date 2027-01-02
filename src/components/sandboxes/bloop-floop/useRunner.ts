import { useCallback, useEffect, useRef, useState } from 'react'
import type { RunnerCommand, RunnerReport } from '../../../workers/bloopFloopProtocol'

export interface Runner {
  /** The latest word from the worker, or null when nothing has been started. */
  readonly report: RunnerReport | null
  readonly send: (command: RunnerCommand) => void
  /** Throws the worker away, along with whatever it was doing. */
  readonly reset: () => void
}

/**
 * Owns the worker that programs run in.
 *
 * Reset doesn't ask the worker to stop. It terminates it and starts a
 * fresh one the next time something is run. However badly a program is
 * behaving, that always works.
 */
export function useRunner(): Runner {
  const worker = useRef<Worker | null>(null)
  const [report, setReport] = useState<RunnerReport | null>(null)

  const reset = useCallback(() => {
    worker.current?.terminate()
    worker.current = null
    setReport(null)
  }, [])

  const send = useCallback((command: RunnerCommand) => {
    if (!worker.current) {
      const created = new Worker(new URL('../../../workers/bloopFloop.worker.ts', import.meta.url), {
        type: 'module',
      })
      created.onmessage = (event: MessageEvent<RunnerReport>) => setReport(event.data)
      created.onerror = (event) => {
        setReport({ state: 'failed', steps: 0, message: event.message || 'The interpreter stopped unexpectedly.' })
      }
      worker.current = created
    }
    worker.current.postMessage(command)
  }, [])

  useEffect(() => () => worker.current?.terminate(), [])

  return { report, send, reset }
}

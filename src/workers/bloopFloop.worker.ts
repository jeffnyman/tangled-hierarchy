import { formatValue, parse, start, type Machine, type StepOutcome } from '../systems/bloop-floop'
import type { RunnerCommand, RunnerReport } from './bloopFloopProtocol'

/*
 * Runs BlooP and FlooP programs away from the page, so that a program that
 * runs for a very long time, or forever, can't freeze it.
 *
 * Being off the main thread isn't enough by itself. A worker that never
 * paused for breath could never hear "stop." So the program also runs on
 * fuel: a fixed number of steps, then a pause to check for messages, then
 * more fuel. And there's a budget on top of that, a total number of steps
 * after which the run pauses itself and waits to be told to go on.
 */

interface WorkerScope {
  onmessage: ((event: MessageEvent<RunnerCommand>) => void) | null
  postMessage(report: RunnerReport): void
}

const scope = self as unknown as WorkerScope

let machine: Machine | null = null
let running = false
let fuelPerTick = 20_000
let budget = 2_000_000
let sinceResumed = 0
let timer: ReturnType<typeof setTimeout> | undefined

function stopped(outcome: Exclude<StepOutcome, { kind: 'running' }>, steps: number): void {
  running = false
  machine = null

  scope.postMessage(
    outcome.kind === 'finished'
      ? { state: 'finished', steps, value: formatValue(outcome.value) }
      : { state: 'failed', steps, ...outcome.problem },
  )
}

function pause(reason: 'asked' | 'budget'): void {
  running = false
  clearTimeout(timer)
  if (machine) {
    scope.postMessage({ state: 'paused', reason, steps: machine.steps, frames: machine.snapshot() })
  }
}

function tick(): void {
  if (!machine || !running) return

  const fuel = Math.min(fuelPerTick, budget - sinceResumed)

  for (let burned = 0; burned < fuel; burned += 1) {
    const outcome = machine.step()
    if (outcome.kind !== 'running') {
      stopped(outcome, machine.steps)
      return
    }
  }

  sinceResumed += fuel

  if (sinceResumed >= budget) {
    pause('budget')
    return
  }

  scope.postMessage({ state: 'running', steps: machine.steps, frames: machine.snapshot() })
  timer = setTimeout(tick, 0)
}

function go(): void {
  sinceResumed = 0
  running = true
  tick()
}

scope.onmessage = ({ data: command }) => {
  switch (command.type) {
    case 'start': {
      clearTimeout(timer)
      running = false
      machine = null

      const program = parse(command.source, command.language)
      if (!program.ok) {
        scope.postMessage({ state: 'failed', steps: 0, message: program.error.message, line: program.error.position.line })
        return
      }

      const started = start(program.value, command.procedure, command.inputs.map(BigInt))
      if (!started.ok) {
        scope.postMessage({ state: 'failed', steps: 0, message: started.error })
        return
      }

      machine = started.value
      fuelPerTick = command.fuelPerTick
      budget = command.budget

      if (command.paused) pause('asked')
      else go()
      return
    }

    case 'pause':
      if (running) pause('asked')
      return

    case 'resume':
      if (!machine || running) return
      fuelPerTick = command.fuelPerTick
      budget = command.budget
      go()
      return

    case 'step': {
      if (!machine) return
      running = false
      clearTimeout(timer)

      const outcome = machine.step()
      if (outcome.kind === 'running') pause('asked')
      else stopped(outcome, machine.steps)
      return
    }
  }
}

import type { FrameSnapshot, Language } from '../systems/bloop-floop'

/** What the page can ask the worker to do. */
export type RunnerCommand =
  | {
      readonly type: 'start'
      readonly source: string
      readonly language: Language
      readonly procedure: string
      /** The numbers to run it on, as digits. */
      readonly inputs: readonly string[]
      /** When set, the run begins paused, waiting to be stepped or continued. */
      readonly paused: boolean
      readonly fuelPerTick: number
      readonly budget: number
    }
  | { readonly type: 'pause' }
  | { readonly type: 'resume'; readonly fuelPerTick: number; readonly budget: number }
  | { readonly type: 'step' }

/** What the worker tells the page, every tick while it runs and whenever it stops. */
export type RunnerReport =
  | { readonly state: 'running'; readonly steps: number; readonly frames: readonly FrameSnapshot[] }
  | {
      readonly state: 'paused'
      /** Whether someone asked for the pause, or the run used up its budget of steps. */
      readonly reason: 'asked' | 'budget'
      readonly steps: number
      readonly frames: readonly FrameSnapshot[]
    }
  | { readonly state: 'finished'; readonly steps: number; readonly value: string }
  | {
      readonly state: 'failed'
      readonly steps: number
      readonly message: string
      /** Where it went wrong, when it went wrong in the middle of running. */
      readonly procedure?: string
      readonly line?: number
    }

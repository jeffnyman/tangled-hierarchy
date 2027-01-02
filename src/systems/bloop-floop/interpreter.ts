import { err, ok, type Result } from '../shared/result'
import type { Block, Expression, Procedure, Program, Statement } from './ast'

/** Everything a program works with is a natural number or a YES/NO answer. */
export type Value = bigint | boolean

/**
 * The biggest number the interpreter will hold: anything up to ten
 * thousand digits. The language has no limit of its own. This one exists
 * so that a program that squares a number over and over fails with a
 * message instead of eating all the memory in the tab.
 */
export const MAX_DIGITS = 10_000
const LARGEST = 10n ** BigInt(MAX_DIGITS)

export function formatValue(value: Value): string {
  if (typeof value === 'boolean') return value ? 'YES' : 'NO'
  return value.toString()
}

/** One procedure that's in the middle of running. */
interface Frame {
  readonly procedure: Procedure
  readonly parameters: ReadonlyMap<string, bigint>
  readonly cells: Map<number, bigint>
  output: Value
  /** The line it's on, or about to run. */
  line: number
}

export interface FrameSnapshot {
  readonly procedure: string
  readonly line: number
  readonly parameters: readonly (readonly [string, string])[]
  /** Every CELL that's been assigned to, lowest number first. */
  readonly cells: readonly (readonly [number, string])[]
  readonly output: string
}

export interface RuntimeProblem {
  readonly message: string
  readonly procedure: string
  readonly line: number
}

export type StepOutcome =
  | { readonly kind: 'running' }
  | { readonly kind: 'finished'; readonly value: Value }
  | { readonly kind: 'failed'; readonly problem: RuntimeProblem }

/**
 * A program that has been started and can be run one step at a time.
 *
 * A step is one thing happening: a statement being carried out, a loop
 * going around again, a procedure being entered. Nothing runs unless
 * `step` is called, which is what lets whoever is driving this stop,
 * pause, or ration it however they like.
 */
export interface Machine {
  step(): StepOutcome
  /** How many steps have been taken so far. */
  readonly steps: number
  /** The procedures in the middle of running, outermost first. */
  snapshot(): FrameSnapshot[]
}

class Failure extends Error {}

/** How a block was left early. A QUIT ends the named block. An ABORT ends the loop around it. */
type Jump = { readonly kind: 'quit' | 'abort'; readonly block: number } | null

/**
 * Starts a procedure running on some numbers.
 *
 * The interpreter is written as generators that yield once per step, so
 * the whole state of a half-finished run is held in suspended function
 * calls and there's no separate machine to keep in sync with the language.
 */
export function start(program: Program, name: string, inputs: readonly bigint[]): Result<Machine, string> {
  const procedures = new Map(program.procedures.map((procedure) => [procedure.name, procedure]))
  const entry = procedures.get(name.toUpperCase())

  if (!entry) return err(`This program doesn't define a procedure called ${name}.`)

  if (entry.parameters.length !== inputs.length) {
    const takes = entry.parameters.length
    return err(`${entry.name} takes ${takes} ${takes === 1 ? 'number' : 'numbers'}, and it was given ${inputs.length}.`)
  }
  if (inputs.some((input) => input < 0n)) {
    return err('Every number in this language is zero or more. There are no negative numbers.')
  }
  if (inputs.some((input) => input >= LARGEST)) {
    return err(`That's more than ${MAX_DIGITS} digits, which is the most this interpreter will hold.`)
  }

  const stack: Frame[] = []
  const top = (): Frame => {
    const frame = stack[stack.length - 1]
    if (!frame) throw new Error('Something is always running while the machine is.')
    return frame
  }

  const checked = (value: bigint): bigint => {
    if (value >= LARGEST) {
      throw new Failure(
        `A number has grown past ${MAX_DIGITS} digits, which is the most this interpreter will hold. The language itself has no such limit.`,
      )
    }
    return value
  }

  const number = (value: Value): bigint => {
    if (typeof value !== 'bigint') throw new Error('The parser only lets numbers through here.')
    return value
  }

  function* evaluate(expression: Expression): Generator<void, Value> {
    const frame = top()

    switch (expression.kind) {
      case 'number':
      case 'boolean':
        return expression.value
      case 'output':
        return frame.output
      case 'cell':
        return frame.cells.get(expression.index) ?? 0n
      case 'parameter':
        return frame.parameters.get(expression.name) ?? 0n
      case 'arithmetic': {
        const left = number(yield* evaluate(expression.left))
        const right = number(yield* evaluate(expression.right))
        return checked(expression.operator === '+' ? left + right : left * right)
      }
      case 'comparison': {
        const left = number(yield* evaluate(expression.left))
        const right = number(yield* evaluate(expression.right))
        return expression.operator === '=' ? left === right : expression.operator === '<' ? left < right : left > right
      }
      case 'logic': {
        const left = yield* evaluate(expression.left)
        const right = yield* evaluate(expression.right)
        return expression.operator === 'AND' ? left === true && right === true : left === true || right === true
      }
      case 'not':
        return (yield* evaluate(expression.operand)) !== true
      case 'call': {
        const values: bigint[] = []
        for (const argument of expression.arguments) values.push(number(yield* evaluate(argument)))

        const procedure = procedures.get(expression.name)
        if (!procedure) throw new Error('The parser only lets calls to defined procedures through.')
        return yield* call(procedure, values)
      }
    }
  }

  function* call(procedure: Procedure, values: readonly bigint[]): Generator<void, Value> {
    const frame: Frame = {
      procedure,
      parameters: new Map(procedure.parameters.map((parameter, index) => [parameter, values[index] ?? 0n])),
      cells: new Map(),
      output: procedure.isTest ? false : 0n,
      line: procedure.position.line,
    }

    stack.push(frame)
    yield
    yield* runBlock(procedure.body)
    stack.pop()

    return frame.output
  }

  function* runBlock(block: Block): Generator<void, Jump> {
    for (const statement of block.statements) {
      const jump = yield* run(statement)
      if (jump) return jump.kind === 'quit' && jump.block === block.number ? null : jump
    }
    return null
  }

  function* run(statement: Statement): Generator<void, Jump> {
    const frame = top()
    frame.line = statement.position.line

    switch (statement.kind) {
      case 'assign': {
        yield
        const value = yield* evaluate(statement.value)
        if (statement.target.kind === 'output') frame.output = value
        else frame.cells.set(statement.target.index, number(value))
        return null
      }

      case 'if': {
        yield
        const holds = yield* evaluate(statement.condition)
        return holds === true ? yield* run(statement.then) : null
      }

      case 'quit':
      case 'abort':
        yield
        return { kind: statement.kind, block: statement.block }

      case 'block':
        return yield* runBlock(statement.block)

      case 'loop': {
        yield
        // The count is worked out once, before the loop starts. Nothing the
        // loop does afterward can change how many times it goes around,
        // which is the whole reason a BlooP program always finishes.
        const times = number(yield* evaluate(statement.count))

        for (let turn = 0n; turn < times; turn += 1n) {
          frame.line = statement.body.position.line
          yield
          const jump = yield* runBlock(statement.body)
          if (jump?.kind === 'abort' && jump.block === statement.body.number) break
          if (jump) return jump
        }
        return null
      }

      case 'mu-loop': {
        yield
        for (;;) {
          frame.line = statement.body.position.line
          yield
          const jump = yield* runBlock(statement.body)
          if (jump?.kind === 'abort' && jump.block === statement.body.number) break
          if (jump) return jump
        }
        return null
      }
    }
  }

  const running = call(entry, inputs)
  let steps = 0
  let finished: StepOutcome | null = null

  return ok({
    get steps() {
      return steps
    },

    step(): StepOutcome {
      if (finished) return finished

      try {
        const next = running.next()
        if (!next.done) {
          steps += 1
          return { kind: 'running' }
        }
        finished = { kind: 'finished', value: next.value }
      } catch (problem) {
        if (!(problem instanceof Failure)) throw problem
        const frame = stack[stack.length - 1]
        finished = {
          kind: 'failed',
          problem: {
            message: problem.message,
            procedure: frame?.procedure.name ?? entry.name,
            line: frame?.line ?? entry.position.line,
          },
        }
      }

      return finished
    },

    snapshot(): FrameSnapshot[] {
      return stack.map((frame) => ({
        procedure: frame.procedure.name,
        line: frame.line,
        parameters: [...frame.parameters].map(([parameter, value]) => [parameter, value.toString()] as const),
        cells: [...frame.cells]
          .sort(([a], [b]) => a - b)
          .map(([index, value]) => [index, value.toString()] as const),
        output: formatValue(frame.output),
      }))
    },
  })
}

export type RunResult =
  | { readonly kind: 'finished'; readonly value: Value; readonly steps: number }
  | { readonly kind: 'out-of-fuel'; readonly steps: number }
  | { readonly kind: 'failed'; readonly problem: RuntimeProblem; readonly steps: number }
  | { readonly kind: 'not-started'; readonly message: string }

/**
 * Runs a procedure until it finishes or the fuel runs out, whichever comes
 * first. Running out of fuel says nothing about whether the program would
 * have finished eventually.
 */
export function run(
  program: Program,
  name: string,
  inputs: readonly bigint[],
  fuel = 1_000_000,
): RunResult {
  const machine = start(program, name, inputs)
  if (!machine.ok) return { kind: 'not-started', message: machine.error }

  while (machine.value.steps < fuel) {
    const outcome = machine.value.step()
    if (outcome.kind === 'finished') return { ...outcome, steps: machine.value.steps }
    if (outcome.kind === 'failed') return { ...outcome, steps: machine.value.steps }
  }

  return { kind: 'out-of-fuel', steps: machine.value.steps }
}

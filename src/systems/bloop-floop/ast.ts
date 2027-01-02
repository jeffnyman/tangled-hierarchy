import type { Position } from './lexer'

export type Language = 'bloop' | 'floop'

export type Expression =
  | { readonly kind: 'number'; readonly value: bigint; readonly position: Position }
  | { readonly kind: 'boolean'; readonly value: boolean; readonly position: Position }
  | { readonly kind: 'output'; readonly position: Position }
  | { readonly kind: 'cell'; readonly index: number; readonly position: Position }
  | { readonly kind: 'parameter'; readonly name: string; readonly position: Position }
  | {
      readonly kind: 'call'
      readonly name: string
      readonly arguments: readonly Expression[]
      readonly position: Position
    }
  | {
      readonly kind: 'arithmetic'
      readonly operator: '+' | '×'
      readonly left: Expression
      readonly right: Expression
      readonly position: Position
    }
  | {
      readonly kind: 'comparison'
      readonly operator: '=' | '<' | '>'
      readonly left: Expression
      readonly right: Expression
      readonly position: Position
    }
  | {
      readonly kind: 'logic'
      readonly operator: 'AND' | 'OR'
      readonly left: Expression
      readonly right: Expression
      readonly position: Position
    }
  | { readonly kind: 'not'; readonly operand: Expression; readonly position: Position }

export type Target =
  | { readonly kind: 'output' }
  | { readonly kind: 'cell'; readonly index: number }

export interface Block {
  readonly number: number
  readonly statements: readonly Statement[]
  readonly position: Position
  /** Where the block's END line is. */
  readonly end: Position
}

export type Statement =
  | {
      readonly kind: 'assign'
      readonly target: Target
      readonly value: Expression
      readonly position: Position
    }
  | {
      readonly kind: 'loop'
      /** Whether it was written LOOP AT MOST. It runs the same either way. */
      readonly atMost: boolean
      readonly count: Expression
      readonly body: Block
      readonly position: Position
    }
  | { readonly kind: 'mu-loop'; readonly body: Block; readonly position: Position }
  | {
      readonly kind: 'if'
      readonly condition: Expression
      readonly then: Statement
      readonly position: Position
    }
  | { readonly kind: 'quit'; readonly block: number; readonly position: Position }
  | { readonly kind: 'abort'; readonly block: number; readonly position: Position }
  | { readonly kind: 'block'; readonly block: Block; readonly position: Position }

export interface Procedure {
  readonly name: string
  readonly parameters: readonly string[]
  /** A procedure whose name ends in a question mark answers YES or NO. */
  readonly isTest: boolean
  readonly body: Block
  readonly position: Position
}

export interface Program {
  readonly language: Language
  /** In the order they were defined, which is the only order they can call each other in. */
  readonly procedures: readonly Procedure[]
}

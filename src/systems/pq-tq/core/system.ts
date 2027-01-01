import { err, ok, type Result } from '../../shared/result'

/**
 * The pq-system and the tq-system are built the same way. Each has three
 * symbols (an operator, q, and the hyphen), well-formed strings of the shape
 * "hyphens, operator, hyphens, q, hyphens," one axiom schema, and one rule
 * that only ever makes strings longer.
 *
 * Everything they share lives here. What makes each one itself (its operator,
 * its axioms, and its rule) is supplied as a spec.
 */

export type Operator = 'p' | 't'

/**
 * The shape of a well-formed string: x hyphens, then the operator, then y
 * hyphens, then q, then z hyphens. All three counts are at least one.
 */
export interface HyphenForm {
  readonly x: number
  readonly y: number
  readonly z: number
}

/** A string seen as chunks: each run of hyphens is one chunk, and so is each operator or q. */
export type Token<Op extends Operator = Operator> =
  | { readonly kind: 'hyphens'; readonly count: number }
  | { readonly kind: Op }
  | { readonly kind: 'q' }

export type ParseError =
  | { readonly kind: 'empty'; readonly message: string }
  | {
      readonly kind: 'illegal-symbol'
      readonly symbol: string
      /** Zero-based index of the offending symbol, after whitespace is removed. */
      readonly position: number
      readonly message: string
    }

export type FormErrorKind =
  | 'no-operator'
  | 'extra-operator'
  | 'no-q'
  | 'extra-q'
  | 'q-before-operator'
  | 'empty-group'

export interface FormError {
  readonly kind: FormErrorKind
  readonly message: string
}

export type RuleError =
  | { readonly kind: 'not-well-formed'; readonly message: string }
  | { readonly kind: 'nothing-to-undo'; readonly message: string }

/**
 * One string in a derivation, with a pointer back to the string it came from.
 *
 * Unlike the MIU-system there's never a choice to make in these systems. One
 * rule, and it applies in exactly one way. So a derivation is a straight line
 * from an axiom, and the only decision is which axiom to start from.
 */
export interface DerivationNode<S extends string> {
  readonly string: S
  readonly parent: DerivationNode<S> | null
  readonly step: 'axiom' | 'rule'
  /** How many times the rule has been applied since the axiom. */
  readonly depth: number
}

export type Verdict<S extends string> =
  | {
      readonly kind: 'theorem'
      readonly form: HyphenForm
      /** The string, then each shorter string reached by undoing the rule, ending at an axiom. */
      readonly trace: readonly S[]
    }
  | {
      readonly kind: 'not-a-theorem'
      readonly reason: 'not-well-formed'
      readonly formError: FormError
    }
  | {
      readonly kind: 'not-a-theorem'
      readonly reason: 'no-axiom-underneath'
      readonly form: HyphenForm
      /** The string, then each shorter string, ending where the rule can't be undone any further. */
      readonly trace: readonly S[]
      readonly explanation: string
    }

export interface HyphenSystemSpec<Op extends Operator> {
  /** What the system is called, as in "the pq-system." */
  readonly name: string
  readonly operator: Op
  /** The axiom schema as a pattern, e.g. "xp-qx-". */
  readonly axiomPattern: string
  /** The rule as a pattern, e.g. "xpyqz → xpy-qz-". */
  readonly rulePattern: string
  /** The rule in plain words. */
  readonly ruleSummary: string
  /** The shape of the axiom that starts with x hyphens. */
  readonly axiomForm: (x: number) => HyphenForm
  /** What the rule does to a well-formed string's shape. */
  readonly applyToForm: (form: HyphenForm) => HyphenForm
  /**
   * The rule run backward. When the rule can't possibly have produced this
   * shape, the error is a sentence saying why.
   */
  readonly undoForm: (form: HyphenForm) => Result<HyphenForm, string>
}

export interface HyphenSystem<Op extends Operator, S extends string> extends HyphenSystemSpec<Op> {
  /**
   * Turns whatever someone typed into a string of the system, if it is one.
   * Whitespace, capital letters, and the various dashes that phones and word
   * processors like to substitute for a hyphen are all forgiven.
   */
  readonly parse: (input: string) => Result<S, ParseError>
  readonly tokenize: (string: S) => Token<Op>[]
  /**
   * Checks whether a string is well-formed and, if so, reports its shape.
   * Well-formed is a much weaker thing than being a theorem. It only means
   * the string has the right outline to be worth asking about.
   */
  readonly analyze: (string: S) => Result<HyphenForm, FormError>
  /** Builds the string with a given shape. The counts must be whole numbers of at least one. */
  readonly formString: (form: HyphenForm) => S
  /** The axiom that starts with a given number of hyphens. */
  readonly axiom: (x: number) => S
  readonly isAxiomForm: (form: HyphenForm) => boolean
  readonly isAxiom: (string: S) => boolean
  /**
   * Applies the system's one rule. The rule cares only about shape. It will
   * happily lengthen a well-formed string that isn't a theorem, and the
   * result won't be a theorem either.
   */
  readonly applyRule: (string: S) => Result<S, RuleError>
  /**
   * Runs the rule backward. This is what makes the system decidable. The rule
   * only ever lengthens, so running it backward only ever shortens, and that
   * can't go on forever.
   */
  readonly undoRule: (string: S) => Result<S, RuleError>
  readonly startFromAxiom: (x: number) => DerivationNode<S>
  readonly extend: (node: DerivationNode<S>) => Result<DerivationNode<S>, RuleError>
  /**
   * Decides whether a string is a theorem, using nothing but the system's own
   * axiom schema and rule.
   *
   * Any theorem that isn't an axiom came from exactly one shorter string, and
   * that one from a shorter one still. Undo the rule until it can't be
   * undone, and look at what's left. Either it's an axiom, or the string was
   * never a theorem. Nothing here knows any arithmetic.
   */
  readonly decide: (string: S) => Verdict<S>
}

export function createHyphenSystem<Op extends Operator, S extends string>(
  spec: HyphenSystemSpec<Op>,
): HyphenSystem<Op, S> {
  const { operator, name } = spec
  const symbols: readonly string[] = [operator, 'q', '-']
  const capitals = new RegExp(`[${operator.toUpperCase()}Q]`, 'g')
  const chunks = new RegExp(`-+|${operator}|q`, 'g')

  function parse(input: string): Result<S, ParseError> {
    const cleaned = input
      .replace(/\s+/g, '')
      .replace(/[\u2010-\u2015\u2212]/g, '-')
      .replace(capitals, (letter) => letter.toLowerCase())

    if (cleaned.length === 0) {
      return err({
        kind: 'empty',
        message: `There is nothing here yet. A ${name} string needs at least one symbol.`,
      })
    }

    const typed = [...cleaned]
    const position = typed.findIndex((symbol) => !symbols.includes(symbol))

    if (position !== -1) {
      const symbol = typed[position] ?? ''
      return err({
        kind: 'illegal-symbol',
        symbol,
        position,
        message: `The ${name}-system only has three symbols: ${operator}, q, and the hyphen. "${symbol}" (symbol ${position + 1}) isn't one of them.`,
      })
    }

    return ok(cleaned as S)
  }

  function tokenize(string: S): Token<Op>[] {
    const tokens: Token<Op>[] = []

    for (const run of string.match(chunks) ?? []) {
      if (run === operator) tokens.push({ kind: operator })
      else if (run === 'q') tokens.push({ kind: 'q' })
      else tokens.push({ kind: 'hyphens', count: run.length })
    }

    return tokens
  }

  function analyze(string: S): Result<HyphenForm, FormError> {
    const operatorCount = string.split(operator).length - 1
    const qCount = string.split('q').length - 1
    const exactlyOne = (symbol: string) => `A well-formed string has exactly one ${symbol}.`

    if (operatorCount === 0) {
      return err({ kind: 'no-operator', message: `${exactlyOne(operator)} This one has none.` })
    }
    if (operatorCount > 1) {
      return err({
        kind: 'extra-operator',
        message: `${exactlyOne(operator)} This one has ${operatorCount}.`,
      })
    }
    if (qCount === 0) {
      return err({ kind: 'no-q', message: `${exactlyOne('q')} This one has none.` })
    }
    if (qCount > 1) {
      return err({ kind: 'extra-q', message: `${exactlyOne('q')} This one has ${qCount}.` })
    }

    const operatorAt = string.indexOf(operator)
    const qAt = string.indexOf('q')

    if (qAt < operatorAt) {
      return err({
        kind: 'q-before-operator',
        message: `In a well-formed string the ${operator} comes first and the q comes after it. Here the q is ahead of the ${operator}.`,
      })
    }

    const form: HyphenForm = {
      x: operatorAt,
      y: qAt - operatorAt - 1,
      z: string.length - qAt - 1,
    }

    const missing =
      form.x === 0
        ? `before the ${operator}`
        : form.y === 0
          ? `between the ${operator} and the q`
          : form.z === 0
            ? 'after the q'
            : null

    if (missing) {
      return err({
        kind: 'empty-group',
        message: `A well-formed string has at least one hyphen in each of three places: before the ${operator}, between the ${operator} and the q, and after the q. There's nothing ${missing}.`,
      })
    }

    return ok(form)
  }

  function formString(form: HyphenForm): S {
    for (const count of [form.x, form.y, form.z]) {
      if (!Number.isInteger(count) || count < 1) {
        throw new RangeError('Every hyphen group in a well-formed string has at least one hyphen.')
      }
    }
    return `${'-'.repeat(form.x)}${operator}${'-'.repeat(form.y)}q${'-'.repeat(form.z)}` as S
  }

  function axiom(x: number): S {
    if (!Number.isInteger(x) || x < 1) {
      throw new RangeError('An axiom starts with at least one hyphen.')
    }
    return formString(spec.axiomForm(x))
  }

  function isAxiomForm(form: HyphenForm): boolean {
    const expected = spec.axiomForm(form.x)
    return form.y === expected.y && form.z === expected.z
  }

  function isAxiom(string: S): boolean {
    const form = analyze(string)
    return form.ok && isAxiomForm(form.value)
  }

  function notWellFormed(error: FormError): RuleError {
    return {
      kind: 'not-well-formed',
      message: `The rule only applies to a string with the shape x ${operator} y q z. ${error.message}`,
    }
  }

  function applyRule(string: S): Result<S, RuleError> {
    const form = analyze(string)
    if (!form.ok) return err(notWellFormed(form.error))
    return ok(formString(spec.applyToForm(form.value)))
  }

  function undoRule(string: S): Result<S, RuleError> {
    const form = analyze(string)
    if (!form.ok) return err(notWellFormed(form.error))

    const undone = spec.undoForm(form.value)

    if (!undone.ok) {
      return err({
        kind: 'nothing-to-undo',
        message: `The rule can't have produced ${string}. ${undone.error}`,
      })
    }

    return ok(formString(undone.value))
  }

  function startFromAxiom(x: number): DerivationNode<S> {
    return { string: axiom(x), parent: null, step: 'axiom', depth: 0 }
  }

  function extend(node: DerivationNode<S>): Result<DerivationNode<S>, RuleError> {
    const next = applyRule(node.string)
    if (!next.ok) return err(next.error)
    return ok({ string: next.value, parent: node, step: 'rule', depth: node.depth + 1 })
  }

  function decide(string: S): Verdict<S> {
    const form = analyze(string)

    if (!form.ok) {
      return { kind: 'not-a-theorem', reason: 'not-well-formed', formError: form.error }
    }

    const trace: S[] = [string]
    let current = string

    for (let undone = undoRule(current); undone.ok; undone = undoRule(current)) {
      current = undone.value
      trace.push(current)
    }

    const bottom = analyze(current)
    if (!bottom.ok) throw new Error('Undoing the rule always leaves a well-formed string.')

    if (isAxiomForm(bottom.value)) {
      return { kind: 'theorem', form: form.value, trace }
    }

    const steps = trace.length - 1
    const arrival =
      steps === 0
        ? `The rule can't be undone on ${string} at all`
        : `Undo the rule ${steps === 1 ? 'once' : `${steps} times`} and you reach ${current}, where it can't be undone any further`
    const start = bottom.value.x === 1 ? 'one hyphen' : `${bottom.value.x} hyphens`

    return {
      kind: 'not-a-theorem',
      reason: 'no-axiom-underneath',
      form: form.value,
      trace,
      explanation: `${arrival}. That isn't an axiom. The only axiom that starts with ${start} is ${axiom(bottom.value.x)}.`,
    }
  }

  return {
    ...spec,
    parse,
    tokenize,
    analyze,
    formString,
    axiom,
    isAxiomForm,
    isAxiom,
    applyRule,
    undoRule,
    startFromAxiom,
    extend,
    decide,
  }
}

/** Every node from the axiom down to this one, in order. */
export function pathTo<S extends string>(node: DerivationNode<S>): DerivationNode<S>[] {
  const path: DerivationNode<S>[] = []
  for (let current: DerivationNode<S> | null = node; current; current = current.parent) {
    path.unshift(current)
  }
  return path
}

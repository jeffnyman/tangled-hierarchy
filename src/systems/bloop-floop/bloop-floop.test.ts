import { describe, expect, it } from 'vitest'
import type { Language } from './ast'
import { EXAMPLE_PROGRAMS } from './examples'
import { formatValue, MAX_DIGITS, run, start, type Value } from './interpreter'
import { tokenize } from './lexer'
import { parse } from './parser'

function program(source: string, language: Language = 'bloop') {
  const parsed = parse(source, language)
  if (!parsed.ok) {
    throw new Error(`line ${parsed.error.position.line}: ${parsed.error.message}`)
  }
  return parsed.value
}

function example(id: string) {
  const found = EXAMPLE_PROGRAMS.find((candidate) => candidate.id === id)
  if (!found) throw new Error(`No example called ${id}`)
  return found
}

/** Runs one of the example programs on some numbers and hands back the answer. */
function answer(id: string, inputs: number[], fuel = 5_000_000, name?: string): Value | string {
  const { source, language, procedure } = example(id)
  const result = run(program(source, language), name ?? procedure, inputs.map(BigInt), fuel)
  return result.kind === 'finished' ? result.value : result.kind
}

/** The message for the first thing wrong with a program. */
function complaint(source: string, language: Language = 'bloop'): string {
  const parsed = parse(source, language)
  return parsed.ok ? 'no complaint' : parsed.error.message
}

const procedure = (body: string, name = 'TEST', parameters = 'N') =>
  `DEFINE PROCEDURE "${name}" [${parameters}]:\nBLOCK 0: BEGIN\n${body}\nBLOCK 0: END.`

describe('tokenize', () => {
  it('ignores case and spacing', () => {
    const loud = tokenize('LOOP AT MOST N TIMES:')
    const quiet = tokenize('loop   at most\n n times :')
    const bare = (tokens: typeof loud) =>
      tokens.ok ? tokens.value.map(({ position: _, ...rest }) => rest) : []
    expect(bare(quiet)).toEqual(bare(loud))
  })

  it('reads a name with hyphens and a question mark as one thing', () => {
    const tokens = tokenize('TWO-TO-THE-THREE-TO-THE [N] PRIME? [N]')
    expect(tokens.ok && tokens.value.filter((token) => token.kind === 'name').map((token) => token.kind === 'name' && token.name)).toEqual([
      'TWO-TO-THE-THREE-TO-THE',
      'N',
      'PRIME?',
      'N',
    ])
  })

  it('takes the other ways of typing the arrow and the times sign', () => {
    const symbols = (source: string) => {
      const tokens = tokenize(source)
      return tokens.ok ? tokens.value.flatMap((token) => (token.kind === 'punctuation' ? [token.symbol] : [])) : []
    }
    expect(symbols('⇐ <= * ×')).toEqual(['<=', '<=', '×', '×'])
  })

  it('reports where a problem is', () => {
    const tokens = tokenize('CELL(0) <= 1;\n  CELL(1) <= 2 # 3;')
    expect(tokens).toMatchObject({ ok: false, error: { position: { line: 2, column: 16 } } })
  })

  it('explains that there is no minus sign', () => {
    const tokens = tokenize('OUTPUT <= 5 - 2;')
    expect(tokens.ok).toBe(false)
    if (!tokens.ok) expect(tokens.error.message).toContain('There is no minus sign')
  })

  it('complains about a quotation mark that never closes', () => {
    expect(tokenize('DEFINE PROCEDURE "MINUS [M,N]:\n')).toMatchObject({ ok: false })
  })
})

describe('parse', () => {
  it('reads every example program', () => {
    for (const { source, language, id } of EXAMPLE_PROGRAMS) {
      const parsed = parse(source, language)
      expect(parsed.ok, `${id}: ${parsed.ok ? '' : parsed.error.message}`).toBe(true)
    }
  })

  it('knows a test from an ordinary procedure by its question mark', () => {
    const { procedures } = program(example('prime').source)
    expect(procedures.map(({ name, isTest }) => [name, isTest])).toEqual([
      ['MINUS', false],
      ['REMAINDER', false],
      ['PRIME?', true],
    ])
  })

  it.each([
    ['', 'There is no program here yet'],
    ['CELL(0) <= 1;', 'A procedure starts with DEFINE PROCEDURE'],
    ['DEFINE PROCEDURE MINUS [M,N]:', "the procedure's name in quotation marks"],
    [procedure('OUTPUT <= N;').replace('END.', 'END'), 'A procedure ends with a period'],
    [procedure('OUTPUT <= N').replace('BLOCK 0: END', ''), 'At the end of an assignment'],
    [procedure('OUTPUT <= N;').replace('BLOCK 0: END.', ''), 'stops before BLOCK 0 is closed'],
    [procedure('OUTPUT <= N;').replace('BLOCK 0: END', 'BLOCK 1: END'), 'This END says BLOCK 1'],
    [procedure('LOOP N TIMES:\nBLOCK 0: BEGIN\nBLOCK 0: END;'), 'already has a BLOCK 0'],
    [procedure('BLOCK 1: BEGIN\nBLOCK 1: END;'), 'has to follow a LOOP'],
    [procedure('QUIT BLOCK 3;'), 'QUIT BLOCK 3 has to be somewhere inside BLOCK 3'],
    [procedure('ABORT LOOP 0;'), "BLOCK 0 isn't the body of a loop"],
    [procedure('ABORT LOOP 4;'), 'ABORT LOOP 4 has to be somewhere inside BLOCK 4'],
    [procedure('OUTPUT <= K;'), "K isn't a name this procedure knows. TEST's only parameter is N"],
    [procedure('OUTPUT <= CELL(N);'), 'A CELL is picked out by a plain number'],
    [procedure('OUTPUT <= TEST [N];'), 'TEST is calling itself'],
    [procedure('OUTPUT <= LATER [N];'), "There's no procedure called LATER defined above this point"],
    [procedure('OUTPUT <= YES;'), "TEST doesn't end in a question mark, so its OUTPUT has to be a number"],
    [procedure('OUTPUT <= 1;', 'TEST?'), 'TEST? ends in a question mark, so its OUTPUT has to be YES or NO'],
    [procedure('CELL(0) <= N < 2;'), 'At the end of an assignment'],
    [procedure('IF N, THEN:\nOUTPUT <= 1;'), 'A condition has to come out as YES or NO, and this is a number'],
    [procedure('IF N = 1 AND N = 2, THEN:\nOUTPUT <= 1;'), 'put the whole combination inside braces'],
    [procedure('IF NOT N = 1, THEN:\nOUTPUT <= 1;'), 'NOT, AND, and OR only work inside braces'],
    [procedure('LOOP YES TIMES:\nBLOCK 1: BEGIN\nBLOCK 1: END;'), 'A loop needs a number of times to run'],
    [procedure('MU-LOOP:\nBLOCK 1: BEGIN\nBLOCK 1: END;'), "MU-LOOP isn't part of BlooP"],
    [procedure('OUTPUT <= 1;', 'TEST', 'N,N'), 'two parameters called N'],
    [`${procedure('OUTPUT <= 1;')}\n${procedure('OUTPUT <= 2;')}`, "There's already a procedure called TEST"],
    [`${procedure('OUTPUT <= N;', 'ONE')}\n${procedure('OUTPUT <= ONE [N,N];')}`, 'ONE takes 1 number, and here it\'s given 2'],
    [`${procedure('OUTPUT <= N;', 'ONE')}\n${procedure('OUTPUT <= ONE;')}`, 'ONE is a procedure, so it needs its arguments'],
    [`${procedure('OUTPUT <= YES;', 'ONE?')}\n${procedure('OUTPUT <= ONE? [N] + 1;')}`, '"+" adds two numbers, and this is a YES-or-NO answer'],
    [procedure('GOTO 5;'), 'A statement starts with CELL, OUTPUT, LOOP, IF, QUIT, or ABORT'],
  ])('rejects a broken program (%#)', (source, message) => {
    expect(complaint(source)).toContain(message)
  })

  it('lets a procedure call only the ones above it', () => {
    const { source } = example('prime')
    const [minus, remainder, prime] = source.split('\n\n')
    expect(complaint([remainder, minus, prime].join('\n\n'))).toContain(
      "There's no procedure called MINUS defined above this point",
    )
  })

  it('allows MU-LOOP in FlooP', () => {
    expect(complaint(procedure('MU-LOOP:\nBLOCK 1: BEGIN\nABORT LOOP 1;\nBLOCK 1: END;'), 'floop')).toBe(
      'no complaint',
    )
  })

  it('says which line a problem is on', () => {
    const parsed = parse(procedure('OUTPUT <= 1;\nOUTPUT <= K;'), 'bloop')
    expect(parsed).toMatchObject({ ok: false, error: { position: { line: 4, column: 11 } } })
  })
})

describe('the book\'s BlooP procedures', () => {
  it.each([
    [[12, 5], 7n],
    [[5, 5], 0n],
    [[3, 5], 0n],
    [[0, 0], 0n],
  ])('MINUS of %s is %s', (inputs, expected) => {
    expect(answer('minus', inputs)).toBe(expected)
  })

  it('REMAINDER agrees with ordinary arithmetic', () => {
    for (let n = 0; n <= 20; n += 1) {
      for (let d = 1; d <= 7; d += 1) {
        expect(answer('prime', [n, d], 100_000, 'REMAINDER'), `${n} mod ${d}`).toBe(BigInt(n % d))
      }
    }
  })

  it('PRIME? picks out the primes, and says YES to 1 as the book prints it', () => {
    const yes: number[] = []
    for (let n = 0; n <= 30; n += 1) {
      if (answer('prime', [n]) === true) yes.push(n)
    }
    expect(yes).toEqual([1, 2, 3, 5, 7, 11, 13, 17, 19, 23, 29])
  })

  it('GOLDBACH? says YES to every even number from 4 to 40', () => {
    for (let n = 4; n <= 40; n += 2) expect(answer('goldbach', [n]), String(n)).toBe(true)
  })

  it('GOLDBACH? says NO to 11, which is not the sum of two primes', () => {
    expect(answer('goldbach', [11])).toBe(false)
  })

  it.each([
    [0, 2n],
    [1, 8n],
    [2, 512n],
    [3, 2n ** 27n],
  ])('TWO-TO-THE-THREE-TO-THE of %s is %s', (n, expected) => {
    expect(answer('two-to-the-three-to-the', [n])).toBe(expected)
  })
})

describe('FlooP', () => {
  it('finds a square root when there is one', () => {
    expect(answer('square-root', [49])).toBe(7n)
    expect(answer('square-root', [0])).toBe(0n)
  })

  it('runs out of fuel looking for one that is not there', () => {
    expect(answer('square-root', [50], 20_000)).toBe('out-of-fuel')
  })

  it.each([
    [1, 0n],
    [2, 1n],
    [6, 8n],
    [7, 16n],
    [27, 111n],
  ])('counts the steps from %s down to 1 (%s)', (n, expected) => {
    expect(answer('wondrous-steps', [n], 20_000_000)).toBe(expected)
  })

  it('keeps hunting for a Goldbach failure until the fuel is gone', () => {
    expect(answer('goldbach-failure', [2], 200_000)).toBe('out-of-fuel')
  })
})

describe('how the language behaves', () => {
  const result = (body: string, inputs: number[] = [5], language: Language = 'bloop') => {
    const outcome = run(program(procedure(body), language), 'TEST', inputs.map(BigInt), 100_000)
    return outcome.kind === 'finished' ? outcome.value : outcome.kind
  }

  it('starts OUTPUT and every CELL at zero', () => {
    expect(result('OUTPUT <= OUTPUT + CELL(7);')).toBe(0n)
  })

  it('starts a test out at NO', () => {
    const outcome = run(program(procedure('IF N = 1, THEN:\nOUTPUT <= YES;', 'TEST?')), 'TEST?', [5n])
    expect(outcome).toMatchObject({ kind: 'finished', value: false })
  })

  it('multiplies before it adds, unless parentheses say otherwise', () => {
    expect(result('OUTPUT <= 2 + 3 × N;')).toBe(17n)
    expect(result('OUTPUT <= (2 + 3) × N;')).toBe(25n)
  })

  it('fixes how many times a loop runs before it starts', () => {
    expect(
      result('CELL(0) <= N;\nLOOP CELL(0) TIMES:\nBLOCK 1: BEGIN\nCELL(0) <= CELL(0) + 1;\nOUTPUT <= OUTPUT + 1;\nBLOCK 1: END;'),
    ).toBe(5n)
  })

  it('moves on to the next time around when a loop body is quit', () => {
    expect(
      result('LOOP N TIMES:\nBLOCK 1: BEGIN\nCELL(0) <= CELL(0) + 1;\nIF CELL(0) < 3, THEN:\nQUIT BLOCK 1;\nOUTPUT <= OUTPUT + 1;\nBLOCK 1: END;'),
    ).toBe(3n)
  })

  it('stops a loop for good when it is aborted', () => {
    expect(
      result('LOOP N TIMES:\nBLOCK 1: BEGIN\nOUTPUT <= OUTPUT + 1;\nIF OUTPUT = 2, THEN:\nABORT LOOP 1;\nBLOCK 1: END;\nOUTPUT <= OUTPUT + 10;'),
    ).toBe(12n)
  })

  it('aborts an outer loop from inside an inner one', () => {
    expect(
      result('LOOP N TIMES:\nBLOCK 1: BEGIN\nLOOP N TIMES:\nBLOCK 2: BEGIN\nOUTPUT <= OUTPUT + 1;\nIF OUTPUT = 7, THEN:\nABORT LOOP 1;\nBLOCK 2: END;\nBLOCK 1: END;'),
    ).toBe(7n)
  })

  it('ends the whole procedure when block 0 is quit', () => {
    expect(result('OUTPUT <= 1;\nQUIT BLOCK 0;\nOUTPUT <= 2;')).toBe(1n)
  })

  it('combines tests with AND, OR, and NOT inside braces', () => {
    const test = (condition: string) => result(`IF ${condition}, THEN:\nOUTPUT <= 1;`)
    expect(test('{N = 5 AND N < 9}')).toBe(1n)
    expect(test('{N = 4 AND N < 9}')).toBe(0n)
    expect(test('{N = 4 OR N > 2}')).toBe(1n)
    expect(test('{NOT N = 4}')).toBe(1n)
    expect(test('{N = 4 OR {N = 5 AND NOT N < 5}}')).toBe(1n)
  })

  it('gives each call its own OUTPUT and CELLs', () => {
    const source = `${procedure('CELL(0) <= 99;\nOUTPUT <= N + 1;', 'INNER')}\n${procedure('CELL(0) <= 7;\nOUTPUT <= INNER [N] + CELL(0);')}`
    expect(run(program(source), 'TEST', [5n])).toMatchObject({ kind: 'finished', value: 13n })
  })

  it('stops with an explanation when a number gets too big to hold', () => {
    const outcome = run(
      program(procedure('OUTPUT <= 10;\nLOOP N TIMES:\nBLOCK 1: BEGIN\nOUTPUT <= OUTPUT × OUTPUT;\nBLOCK 1: END;')),
      'TEST',
      [20n],
    )
    expect(outcome.kind).toBe('failed')
    if (outcome.kind === 'failed') {
      expect(outcome.problem).toMatchObject({ procedure: 'TEST', line: 6 })
      expect(outcome.problem.message).toContain(`${MAX_DIGITS} digits`)
    }
  })
})

describe('start', () => {
  const minus = program(example('minus').source)

  it.each([
    ['PLUS', [1n, 2n], "doesn't define a procedure called PLUS"],
    ['MINUS', [1n], 'MINUS takes 2 numbers, and it was given 1'],
    ['MINUS', [1n, -2n], 'There are no negative numbers'],
  ])('will not start %s on %s', (name, inputs, message) => {
    const machine = start(minus, name, inputs)
    expect(machine.ok).toBe(false)
    if (!machine.ok) expect(machine.error).toContain(message)
  })

  it('finds a procedure whatever case its name is typed in', () => {
    expect(start(minus, 'minus', [3n, 1n]).ok).toBe(true)
  })

  it('runs one step at a time and shows where it is', () => {
    const machine = start(minus, 'MINUS', [3n, 1n])
    if (!machine.ok) throw new Error(machine.error)

    expect(machine.value.step()).toEqual({ kind: 'running' })
    expect(machine.value.snapshot()).toEqual([
      { procedure: 'MINUS', line: 1, parameters: [['M', '3'], ['N', '1']], cells: [], output: '0' },
    ])

    let outcome = machine.value.step()
    while (outcome.kind === 'running') outcome = machine.value.step()

    expect(outcome).toEqual({ kind: 'finished', value: 2n })
    expect(machine.value.snapshot()).toEqual([])
    expect(machine.value.step()).toEqual({ kind: 'finished', value: 2n })
  })

  it('shows every procedure that is in the middle of running', () => {
    const { source } = example('prime')
    const machine = start(program(source), 'PRIME?', [7n])
    if (!machine.ok) throw new Error(machine.error)

    let deepest: string[] = []
    while (machine.value.step().kind === 'running') {
      const names = machine.value.snapshot().map((frame) => frame.procedure)
      if (names.length > deepest.length) deepest = names
    }
    expect(deepest).toEqual(['PRIME?', 'REMAINDER', 'MINUS'])
  })
})

describe('formatValue', () => {
  it('writes answers the way the language does', () => {
    expect([formatValue(true), formatValue(false), formatValue(512n)]).toEqual(['YES', 'NO', '512'])
  })
})

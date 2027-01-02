import type { Language } from './ast'

const MINUS = `DEFINE PROCEDURE "MINUS" [M,N]:
BLOCK 0: BEGIN
    IF M < N, THEN:
    QUIT BLOCK 0;
    LOOP AT MOST M + 1 TIMES:
    BLOCK 1: BEGIN
        IF OUTPUT + N = M, THEN:
        ABORT LOOP 1;
        OUTPUT <= OUTPUT + 1;
    BLOCK 1: END;
BLOCK 0: END.`

const REMAINDER = `DEFINE PROCEDURE "REMAINDER" [N,D]:
BLOCK 0: BEGIN
    IF D = 0, THEN:
    QUIT BLOCK 0;
    LOOP AT MOST N TIMES:
    BLOCK 1: BEGIN
        IF N < CELL(0) + D, THEN:
        ABORT LOOP 1;
        CELL(0) <= CELL(0) + D;
    BLOCK 1: END;
    OUTPUT <= MINUS [N,CELL(0)];
BLOCK 0: END.`

const PRIME = `DEFINE PROCEDURE "PRIME?" [N]:
BLOCK 0: BEGIN
    IF N = 0, THEN:
    QUIT BLOCK 0;
    CELL(0) <= 2;
    LOOP AT MOST MINUS [N,2] TIMES:
    BLOCK 1: BEGIN
        IF REMAINDER [N,CELL(0)] = 0, THEN:
        QUIT BLOCK 0;
        CELL(0) <= CELL(0) + 1;
    BLOCK 1: END;
    OUTPUT <= YES;
BLOCK 0: END.`

const GOLDBACH = `DEFINE PROCEDURE "GOLDBACH?" [N]:
BLOCK 0: BEGIN
    CELL(0) <= 2;
    LOOP AT MOST N TIMES:
    BLOCK 1: BEGIN
        IF {PRIME? [CELL(0)] AND PRIME? [MINUS [N,CELL(0)]]}, THEN:
        BLOCK 2: BEGIN
            OUTPUT <= YES;
            QUIT BLOCK 0;
        BLOCK 2: END
        CELL(0) <= CELL(0) + 1;
    BLOCK 1: END;
BLOCK 0: END.`

const TWO_TO_THE_THREE_TO_THE = `DEFINE PROCEDURE "TWO-TO-THE-THREE-TO-THE" [N]:
BLOCK 0: BEGIN
    CELL(0) <= 1;
    LOOP N TIMES:
    BLOCK 1: BEGIN
        CELL(0) <= 3 × CELL(0);
    BLOCK 1: END;
    CELL(1) <= 1;
    LOOP CELL(0) TIMES:
    BLOCK 2: BEGIN
        CELL(1) <= 2 × CELL(1);
    BLOCK 2: END;
    OUTPUT <= CELL(1);
BLOCK 0: END.`

const HALF = `DEFINE PROCEDURE "HALF" [N]:
BLOCK 0: BEGIN
    LOOP AT MOST N TIMES:
    BLOCK 1: BEGIN
        IF N < 2 × OUTPUT + 2, THEN:
        ABORT LOOP 1;
        OUTPUT <= OUTPUT + 1;
    BLOCK 1: END;
BLOCK 0: END.`

const EVEN = `DEFINE PROCEDURE "EVEN?" [N]:
BLOCK 0: BEGIN
    IF 2 × HALF [N] = N, THEN:
    OUTPUT <= YES;
BLOCK 0: END.`

const SQUARE_ROOT = `DEFINE PROCEDURE "SQUARE-ROOT" [N]:
BLOCK 0: BEGIN
    MU-LOOP:
    BLOCK 1: BEGIN
        IF OUTPUT × OUTPUT = N, THEN:
        ABORT LOOP 1;
        OUTPUT <= OUTPUT + 1;
    BLOCK 1: END;
BLOCK 0: END.`

const WONDROUS_STEPS = `DEFINE PROCEDURE "WONDROUS-STEPS" [N]:
BLOCK 0: BEGIN
    IF N = 0, THEN:
    QUIT BLOCK 0;
    CELL(0) <= N;
    MU-LOOP:
    BLOCK 1: BEGIN
        IF CELL(0) = 1, THEN:
        ABORT LOOP 1;
        OUTPUT <= OUTPUT + 1;
        IF EVEN? [CELL(0)], THEN:
        BLOCK 2: BEGIN
            CELL(0) <= HALF [CELL(0)];
            QUIT BLOCK 1;
        BLOCK 2: END;
        CELL(0) <= 3 × CELL(0) + 1;
    BLOCK 1: END;
BLOCK 0: END.`

const GOLDBACH_FAILURE = `DEFINE PROCEDURE "GOLDBACH-FAILURE" [START]:
BLOCK 0: BEGIN
    OUTPUT <= 2 × START;
    MU-LOOP:
    BLOCK 1: BEGIN
        IF {NOT GOLDBACH? [OUTPUT]}, THEN:
        ABORT LOOP 1;
        OUTPUT <= OUTPUT + 2;
    BLOCK 1: END;
BLOCK 0: END.`

const together = (...procedures: string[]) => procedures.join('\n\n')

export interface ExampleProgram {
  readonly id: string
  readonly title: string
  readonly language: Language
  /** Whether the procedure being shown off is one of the book's, or was written for this lab. */
  readonly from: 'book' | 'lab'
  /** What it's for, and what to try. */
  readonly note: string
  readonly source: string
  /** The procedure to run, and numbers to start it with. */
  readonly procedure: string
  readonly inputs: readonly string[]
}

/**
 * Programs to load and run.
 *
 * MINUS, PRIME?, GOLDBACH?, and TWO-TO-THE-THREE-TO-THE are the book's own
 * procedures, typed in as it prints them. The book leaves REMAINDER for
 * the reader, so that one is this lab's, along with all of the FlooP
 * programs.
 */
export const EXAMPLE_PROGRAMS: readonly ExampleProgram[] = [
  {
    id: 'minus',
    title: 'MINUS',
    language: 'bloop',
    from: 'book',
    note: "Subtraction, which BlooP doesn't have built in. It counts up from zero until adding N gets to M. Ask for 3 minus 5 and see what it says.",
    source: MINUS,
    procedure: 'MINUS',
    inputs: ['12', '5'],
  },
  {
    id: 'prime',
    title: 'PRIME?',
    language: 'bloop',
    from: 'book',
    note: 'A test, so it answers YES or NO. MINUS and PRIME? are from the book. It uses a REMAINDER procedure without giving one, so that one is mine. Try it on 1 and see whether you agree with it.',
    source: together(MINUS, REMAINDER, PRIME),
    procedure: 'PRIME?',
    inputs: ['31'],
  },
  {
    id: 'goldbach',
    title: 'GOLDBACH?',
    language: 'bloop',
    from: 'book',
    note: 'Is N the sum of two primes? The loop is bounded by N, so this always finishes, however big N is.',
    source: together(MINUS, REMAINDER, PRIME, GOLDBACH),
    procedure: 'GOLDBACH?',
    inputs: ['28'],
  },
  {
    id: 'two-to-the-three-to-the',
    title: 'TWO-TO-THE-THREE-TO-THE',
    language: 'bloop',
    from: 'book',
    note: 'Two raised to the power of three raised to the power of N. Every loop is bounded, so it always finishes. But try 3, then 5, then 9, and look at the size of what comes back. "Always finishes" makes no promise about how big or how long.',
    source: TWO_TO_THE_THREE_TO_THE,
    procedure: 'TWO-TO-THE-THREE-TO-THE',
    inputs: ['2'],
  },
  {
    id: 'square-root',
    title: 'SQUARE-ROOT',
    language: 'floop',
    from: 'lab',
    note: 'Counts up until it finds a number whose square is N. Give it 49 and it stops at 7. Give it 50 and it never stops, because there is nothing to find.',
    source: SQUARE_ROOT,
    procedure: 'SQUARE-ROOT',
    inputs: ['49'],
  },
  {
    id: 'wondrous-steps',
    title: 'WONDROUS-STEPS',
    language: 'floop',
    from: 'lab',
    note: 'Halve the number if it is even, triple it and add one if it is odd, and count the steps until you reach 1. It has stopped for every number anyone has tried. Nobody has proved it always will.',
    source: together(HALF, EVEN, WONDROUS_STEPS),
    procedure: 'WONDROUS-STEPS',
    inputs: ['27'],
  },
  {
    id: 'goldbach-failure',
    title: 'GOLDBACH-FAILURE',
    language: 'floop',
    from: 'lab',
    note: "Hunts through the even numbers, from twice START on up, for one that isn't the sum of two primes. If it ever stops, it has settled a question that's been open since 1742. Don't wait up.",
    source: together(MINUS, REMAINDER, PRIME, GOLDBACH, GOLDBACH_FAILURE),
    procedure: 'GOLDBACH-FAILURE',
    inputs: ['2'],
  },
]

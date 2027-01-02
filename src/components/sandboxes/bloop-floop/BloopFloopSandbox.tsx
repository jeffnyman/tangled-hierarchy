import { useState } from 'react'
import {
  EXAMPLE_PROGRAMS,
  parse,
  type ExampleProgram,
  type FrameSnapshot,
  type Language,
} from '../../../systems/bloop-floop'
import type { RunnerReport } from '../../../workers/bloopFloopProtocol'
import { useRunner } from './useRunner'

const FIRST = EXAMPLE_PROGRAMS[0] as ExampleProgram

const LANGUAGES: readonly { readonly language: Language; readonly label: string }[] = [
  { language: 'bloop', label: 'BlooP' },
  { language: 'floop', label: 'FlooP' },
]

const DEFAULT_FUEL = 20_000
const DEFAULT_BUDGET = 2_000_000
const MOST_DIGITS_SHOWN = 300

const count = (value: number) => value.toLocaleString('en-US')

/** A number as digits, cut short if it runs to hundreds of them. */
function shorten(digits: string): string {
  if (digits.length <= MOST_DIGITS_SHOWN) return digits
  return `${digits.slice(0, MOST_DIGITS_SHOWN)}… (${count(digits.length)} digits in all)`
}

const button =
  'rounded border border-stone-300 px-3 py-1.5 hover:bg-stone-100 disabled:opacity-40 disabled:hover:bg-transparent'
const primary =
  'rounded bg-stone-800 px-3 py-1.5 font-semibold text-white hover:bg-stone-700 disabled:opacity-40 disabled:hover:bg-stone-800'

export function BloopFloopSandbox() {
  const [language, setLanguage] = useState<Language>(FIRST.language)
  const [source, setSource] = useState(FIRST.source)
  const [note, setNote] = useState<ExampleProgram | null>(FIRST)
  const [chosen, setChosen] = useState(FIRST.procedure)
  const [inputs, setInputs] = useState<readonly string[]>(FIRST.inputs)
  const [fuelPerTick, setFuelPerTick] = useState(DEFAULT_FUEL)
  const [budget, setBudget] = useState(DEFAULT_BUDGET)
  const { report, send, reset } = useRunner()

  const parsed = parse(source, language)
  const procedures = parsed.ok ? parsed.value.procedures : []
  const procedure = procedures.find((candidate) => candidate.name === chosen) ?? procedures.at(-1)
  const lines = source.split('\n')

  const values = (procedure?.parameters ?? []).map((_, index) => inputs[index] ?? '0')
  const badInput = values.findIndex((value) => !/^\d+$/.test(value.trim()))
  const ready = parsed.ok && procedure !== undefined && badInput === -1

  const active = report?.state === 'running' || report?.state === 'paused'

  function edit(next: string, nextLanguage: Language = language) {
    setSource(next)
    setLanguage(nextLanguage)
    setNote(null)
    reset()
  }

  function load(example: ExampleProgram) {
    setSource(example.source)
    setLanguage(example.language)
    setNote(example)
    setChosen(example.procedure)
    setInputs(example.inputs)
    reset()
  }

  function begin(paused: boolean) {
    if (!ready || !procedure) return
    send({
      type: 'start',
      source,
      language,
      procedure: procedure.name,
      inputs: values.map((value) => value.trim()),
      paused,
      fuelPerTick,
      budget,
    })
  }

  function step() {
    if (!active) begin(true)
    send({ type: 'step' })
  }

  return (
    <div className="space-y-6 text-stone-900">
      <section aria-labelledby="bloop-program" className="rounded-lg border border-stone-300 bg-white p-5">
        <h2 id="bloop-program" className="text-sm font-semibold tracking-wide text-stone-500 uppercase">
          The program
        </h2>

        <div
          role="group"
          aria-label="Choose a language"
          className="mt-3 grid grid-cols-2 gap-1 rounded bg-stone-100 p-1"
        >
          {LANGUAGES.map((option) => (
            <button
              key={option.language}
              type="button"
              onClick={() => edit(source, option.language)}
              aria-pressed={language === option.language}
              className="rounded py-1.5 text-sm font-semibold text-stone-600 aria-pressed:bg-white aria-pressed:text-stone-900 aria-pressed:shadow-sm"
            >
              {option.label}
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-stone-600">
          {language === 'bloop'
            ? 'Every loop has to say ahead of time how many times it can run, at most.'
            : 'Everything BlooP has, plus MU-LOOP, which runs until something inside it says stop.'}
        </p>

        <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-stone-600">Load one:</span>
          {EXAMPLE_PROGRAMS.map((example) => (
            <button
              key={example.id}
              type="button"
              onClick={() => load(example)}
              aria-pressed={note === example}
              className="rounded border border-stone-300 px-2 py-0.5 font-mono hover:bg-stone-100 aria-pressed:bg-amber-100"
            >
              {example.title}
              <span className="ml-1 font-sans text-stone-500">
                {example.language === 'bloop' ? 'BlooP' : 'FlooP'}
              </span>
            </button>
          ))}
        </div>
        {note && (
          <p className="mt-2 text-sm text-stone-700">
            {note.note}{' '}
            <span className="text-stone-500">
              {note.from === 'book' ? '(From the book.)' : '(Written for this lab.)'}
            </span>
          </p>
        )}

        <label className="mt-4 block text-sm">
          <span className="sr-only">Program text</span>
          <textarea
            value={source}
            onChange={(event) => edit(event.target.value)}
            rows={Math.min(26, Math.max(12, lines.length + 1))}
            spellCheck={false}
            autoCapitalize="none"
            autoCorrect="off"
            wrap="off"
            className="block w-full rounded border border-stone-300 px-3 py-2 font-mono text-xs leading-relaxed"
          />
        </label>
        <p className="mt-1 text-xs text-stone-600">
          Type <span className="font-mono">{'<='}</span> for the assignment arrow and{' '}
          <span className="font-mono">*</span> for ×. Case and spacing don't matter.
        </p>

        <div aria-live="polite" className="mt-3 text-sm">
          {parsed.ok ? (
            <p className="text-emerald-800">
              This reads fine. It defines {procedures.map((each) => each.name).join(', ')}.
            </p>
          ) : (
            <div className="text-red-800">
              <p>
                <strong>Line {parsed.error.position.line}.</strong> {parsed.error.message}
              </p>
              <pre className="mt-1 overflow-x-auto rounded bg-red-50 px-2 py-1 font-mono text-xs">
                {lines[parsed.error.position.line - 1] ?? ''}
              </pre>
            </div>
          )}
        </div>
      </section>

      <section aria-labelledby="bloop-run" className="rounded-lg border border-stone-300 bg-white p-5">
        <h2 id="bloop-run" className="text-sm font-semibold tracking-wide text-stone-500 uppercase">
          Run it
        </h2>

        {procedure ? (
          <div className="mt-3 flex flex-wrap items-end gap-3 text-sm">
            <label>
              <span className="block text-xs text-stone-600">Procedure</span>
              <select
                value={procedure.name}
                onChange={(event) => {
                  setChosen(event.target.value)
                  reset()
                }}
                className="mt-1 rounded border border-stone-300 px-2 py-1.5 font-mono"
              >
                {procedures.map((each) => (
                  <option key={each.name} value={each.name}>
                    {each.name}
                  </option>
                ))}
              </select>
            </label>
            {procedure.parameters.map((parameter, index) => (
              <label key={parameter}>
                <span className="block font-mono text-xs text-stone-600">{parameter}</span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={values[index]}
                  onChange={(event) => {
                    const next = [...values]
                    next[index] = event.target.value
                    setInputs(next)
                    reset()
                  }}
                  className="mt-1 w-24 rounded border border-stone-300 px-2 py-1.5 font-mono"
                />
              </label>
            ))}
          </div>
        ) : (
          <p className="mt-3 text-sm text-stone-600">
            There's nothing to run until the program above reads properly.
          </p>
        )}
        {procedure && badInput !== -1 && (
          <p className="mt-2 text-sm text-red-800">
            {procedure.parameters[badInput]} has to be a whole number, zero or more. Those are the
            only numbers this language has.
          </p>
        )}

        <div className="mt-4 flex flex-wrap gap-2 text-sm">
          <button type="button" onClick={() => begin(false)} disabled={!ready} className={primary}>
            {report ? 'Run again' : 'Run'}
          </button>
          {report?.state === 'running' ? (
            <button type="button" onClick={() => send({ type: 'pause' })} className={button}>
              Pause
            </button>
          ) : (
            <button
              type="button"
              onClick={() => send({ type: 'resume', fuelPerTick, budget })}
              disabled={report?.state !== 'paused'}
              className={button}
            >
              Continue
            </button>
          )}
          <button
            type="button"
            onClick={step}
            disabled={!ready || report?.state === 'running'}
            className={button}
          >
            Step
          </button>
          <button type="button" onClick={reset} disabled={!report} className={button}>
            Reset
          </button>
        </div>

        <div aria-live="polite" className="mt-4 text-sm leading-relaxed">
          <Status report={report} />
        </div>

        {active && report.frames.length > 0 && <Frames frames={report.frames} lines={lines} />}

        <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 border-t border-stone-200 pt-4 text-xs text-stone-600">
          <Setting
            label="Steps per burst"
            value={fuelPerTick}
            min={1}
            max={500_000}
            onChange={setFuelPerTick}
          />
          <Setting
            label="Pause by itself after"
            suffix="steps"
            value={budget}
            min={1_000}
            max={500_000_000}
            onChange={setBudget}
          />
        </div>
        <p className="mt-2 text-xs text-stone-600">
          The program runs in bursts, and checks between bursts whether you've asked it to stop. It
          also pauses by itself now and then, so nothing runs away while you aren't looking.
        </p>
      </section>
    </div>
  )
}

function Status({ report }: { readonly report: RunnerReport | null }) {
  if (!report) {
    return <p className="text-stone-600">Nothing is running.</p>
  }

  switch (report.state) {
    case 'running':
      return (
        <p>
          <strong>Running.</strong> {count(report.steps)} steps so far.
        </p>
      )
    case 'paused':
      return (
        <p>
          <strong>Paused</strong> after {count(report.steps)} {report.steps === 1 ? 'step' : 'steps'}.{' '}
          {report.reason === 'budget' &&
            "It stopped itself because it had used up its allowance. That tells you nothing about whether it would have finished. Press Continue to let it go on."}
        </p>
      )
    case 'finished':
      return (
        <div>
          <p>
            <strong>Finished</strong> in {count(report.steps)} steps. It answered:
          </p>
          <p className="mt-1 font-mono text-lg break-all">{shorten(report.value)}</p>
        </div>
      )
    case 'failed':
      return (
        <p className="text-red-800">
          <strong>
            Stopped
            {report.procedure && report.line ? ` in ${report.procedure}, on line ${report.line}` : ''}.
          </strong>{' '}
          {report.message}
        </p>
      )
  }
}

interface FramesProps {
  readonly frames: readonly FrameSnapshot[]
  readonly lines: readonly string[]
}

/** The procedures in the middle of running, innermost first, and what each is holding. */
function Frames({ frames, lines }: FramesProps) {
  return (
    <div className="mt-4">
      <h3 className="text-sm font-semibold">Where it is</h3>
      <ol className="mt-2 space-y-2">
        {[...frames].reverse().map((frame, index) => (
          <li key={frames.length - index} className="rounded bg-stone-50 px-3 py-2 text-xs">
            <p className="text-stone-600">
              {index === 0 ? 'Running ' : 'Waiting in '}
              <span className="font-mono font-semibold text-stone-900">{frame.procedure}</span>, line{' '}
              {frame.line}
            </p>
            <pre className="mt-1 overflow-x-auto font-mono text-stone-900">
              {(lines[frame.line - 1] ?? '').trim()}
            </pre>
            <dl className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 font-mono">
              {frame.parameters.map(([name, value]) => (
                <Holding key={name} name={name} value={value} />
              ))}
              <Holding name="OUTPUT" value={frame.output} />
              {frame.cells.map(([cell, value]) => (
                <Holding key={cell} name={`CELL(${cell})`} value={value} />
              ))}
            </dl>
          </li>
        ))}
      </ol>
    </div>
  )
}

function Holding({ name, value }: { readonly name: string; readonly value: string }) {
  return (
    <div className="flex min-w-0 gap-1.5">
      <dt className="text-stone-500">{name}</dt>
      <dd className="min-w-0 break-all">{shorten(value)}</dd>
    </div>
  )
}

interface SettingProps {
  readonly label: string
  readonly suffix?: string
  readonly value: number
  readonly min: number
  readonly max: number
  readonly onChange: (value: number) => void
}

function Setting({ label, suffix, value, min, max, onChange }: SettingProps) {
  return (
    <label className="flex flex-wrap items-center gap-2">
      {label}
      <input
        type="number"
        min={min}
        max={max}
        value={value}
        onChange={(event) => {
          const typed = event.target.valueAsNumber
          if (Number.isFinite(typed)) onChange(Math.min(max, Math.max(min, Math.round(typed))))
        }}
        className="w-28 rounded border border-stone-300 px-2 py-1 font-mono"
      />
      {suffix}
    </label>
  )
}

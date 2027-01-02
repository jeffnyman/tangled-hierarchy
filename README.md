# GEB Interactive Lab

Douglas Hofstadter's *Gödel, Escher, Bach: An Eternal Golden Braid* is full of formal systems you're meant to play with: the MIU-system, the pq-system, Typographical Number Theory, BlooP and FlooP, and more. The trouble is that playing with them on paper gets tedious fast, and it's easy to lose the thread of *why* you're pushing these symbols around in the first place.

This project is my attempt to fix that. It's a web app where you can actually run these systems in your browser, and where each one comes with an explanation of how it works and what it's doing in the book's larger argument.

## The idea

Every system here has to do two jobs, and I treat them as equally important:

1. **Let you explore.** Sandboxes, derivation trees, proof checkers, and interpreters, all running in your browser with nothing to install.
2. **Help you understand.** A guided explanation sitting right next to the thing you're playing with: the rules, what they mean (or pointedly don't mean), and how the system connects to the bigger themes of recursion, self-reference, and Gödel's Incompleteness Theorem.

A sandbox without an explanation is a toy. An explanation without a sandbox is just another essay about the book. I want both.

## What's planned

Here's the order I'm building things in:

1. The MIU-system (and why the MU puzzle can't be solved from the inside)
2. The pq-system and tq-system
3. The C-system and P-system
4. The Propositional Calculus
5. The MIU-system turned into arithmetic, which is the bridge to Gödel
6. BlooP and FlooP
7. Typographical Number Theory
8. Gödel numbering for TNT

Recursive sequences, Diagram G, and Typogenetics will slot in along the way.

## Where things stand

Here's what's up and running so far.

- **The MIU-system.** Derive strings by hand, let a search hunt for a string on your behalf, and then see why no search was ever going to find `MU`.
- **The pq-system.** Build theorems from any axiom, check whether any string is a theorem, and flip between different ways of reading the symbols to see where meaning comes from (and where it doesn't).
- **The tq-system.** The pq-system's sibling, where one small change to the rule turns addition into multiplication. It shares the pq-system's sandbox.
- **The C-system and P-system.** Two ways of going after the primes. One builds the composites on top of the tq-system and leaves the primes behind as gaps. The other derives the primes directly, a line at a time. Together they're the lab's introduction to figure and ground.
- **The Propositional Calculus.** Build derivations with nested fantasies, type formulas without hunting for symbols, and check any formula against its truth table.
- **The MIU-system, in numbers.** The MIU-system again, with its strings written as numbers and its rules written as arithmetic, side by side on the same derivation. This is the bridge to Gödel numbering.
- **BlooP and FlooP.** Write and run programs in the book's two little languages, step through them a line at a time, and pause or stop one that's never going to finish.
- **Typographical Number Theory.** Build derivations from the five axioms with a checker that enforces every rule, including the restrictions on variables, and check whether any string is well-formed.
- **Gödel numbering.** Turn any string of TNT into a number and back, see a whole derivation as a single number, check whether two numbers form a proof-pair, and follow the construction of the sentence that says it can't be proved.

The rest of the list above is still to come.

## Running it locally

You'll need [Node.js](https://nodejs.org/).

```sh
npm install
npm run dev
```

The other commands you'll want:

```sh
npm run test    # run the test suite for the system engines
npm run build   # type-check and build the static site
```

## How it's built

It's a React and TypeScript app built with Vite, styled with Tailwind CSS, and deployed to GitHub Pages as a static site. There's no server and no database.

The one architectural rule I care most about: the logic for each formal system lives in `src/systems/` as plain TypeScript with no React in it. That keeps the engines easy to test, and it means the part that has to be *right* is kept apart from the part that has to look good.

## A note on the book

This is an independent companion to *Gödel, Escher, Bach*. It isn't affiliated with or endorsed by Douglas Hofstadter or his publisher. The explanations are my own words, not the book's. If you haven't read the book, this project is not a substitute, and I'd encourage you to go read it.

## License

There are two licenses here, because there are two kinds of work:

- The **code** is under the [MIT License](LICENSE).
- The **explanations** and other written content (everything in `src/content/`) are under [Creative Commons Attribution 4.0 International](LICENSE-CONTENT).

Both cover only my own work. Neither grants any rights to the book's material.

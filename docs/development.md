# LocoBasic

## Role and language

LocoBasic is a lightweight Locomotive-BASIC-inspired language for calculations
and simple animations. It compiles BASIC to JavaScript and runs in a browser
or Node.js. It is not a CPC emulator: `GOTO` is intentionally unsupported, and
the language/runtime implements its own supported subset and extensions.
Consult `README.md` and `docs/locobasic.ebnf` for language behavior and grammar.

LocoBasic also has syntax/version modes (for example `loco11` and `loco20`);
check the current parser, semantics, and tests before assuming a feature is
available in every mode. The README documents differences such as
compile-time-position-sensitive `DEFINT`/`DEG` behavior and BASIC 2 Plus
`FUNCTION`/`SUB` support.

## Layout

- `src/Parser.ts` and `docs/locobasic.ebnf`: parsing and language grammar.
- `src/Semantics.ts`, `SemanticsHelper.ts`, and `arithmetic.ts`: semantic
  analysis and numerical behavior.
- `src/ScriptCreator.ts`: JavaScript generation.
- `src/Core.ts` and `src/main.ts`: public/core application setup and Node entry.
- `src/UI/UI.ts`: browser UI and example interaction.
- `src/VmMessageHandler.ts`, `NodeVmMain.ts`, and `NodeParts.ts`: VM/worker
  integration.
- `public/examples/`: browser examples.
- `tests/`: Vitest suites.

LocoBasic's loader and UI patterns may offer useful examples, but they are
private to this app unless exposed through a documented API. Reuse an approach,
not an internal function, across repository boundaries.

## Program keys and CPC keyboard compatibility

The browser UI recognizes the standalone `REM CPCBasic-keys:` /
apostrophe-comment convention and renders on-screen buttons. Its parser is
currently a lightweight comma-split parser, unlike CPCBasicTS's JSON parser;
do not assume every declaration accepted by CPCBasicTS parses the same way
here.

LocoBasic currently documents and queues program-key input, but it does not
implement the CPC `INKEY(n)` polling function. In particular, CPCBasicTS's
extended key codes 256–335 (`256 + CPC key number`) have CPCBasicTS-specific
held-key semantics and should not be assumed to map to CPC key states in
LocoBasic. Check `src/UI/UI.ts`, parser/semantic support, and tests before
adding or relying on cross-project keyboard behavior.

## Example implementations

LocoBasic supports the same general multiple-implementation pattern as the
other two projects CPCBasic an CPCBasicTS.
`src/Core.ts` normalizes and selects implementations;
`src/UI/UI.ts` provides the picker in the BASIC area and persists the
`implementation` URL value. Keep variants on the one catalog example entry.
On a picker change, the current editor contents are saved to the active
variant, then the selected variant's source is loaded. See
`public/examples/testpimp.js` and relevant tests for prior art. Switching
implementation should continue to respect the existing auto-compile and
auto-execute settings. Update the browser `main.ts` public API and the Node
`NodeParts.ts` loader together when changing the `addItem` signature.

## Validation

Run commands from this repository:

```sh
npm run lint
npm run build
npm test
npm run typecheck:tests
```

`npm test` runs Vitest. `npm run build` includes TypeScript build and Rollup
bundling, copies static assets, and updates generated version metadata. Use
focused Vitest selectors when appropriate, then the full suite for broad
language/compiler changes.

`npm run lint` applies type-aware ESLint rules to both `src` and `tests`; test
files use `tsconfig.tests.json`.

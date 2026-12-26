# TypeScript And Code Style

Tooling enforces the style. Run `pnpm lint` and `pnpm format:fix` before you push.

- **Formatting:** oxfmt with single quotes, trailing commas, and sorted imports.
- **Linting:** Oxlint with [`@callstack/oxlint-preset`](https://github.com/callstack/oxlint-preset) (`oxlint.config.mts`), with type-aware rules through `tsrs`. All rules are errors. If a rule does not fit the repo, turn it off in the config, not in many files.

## Comments

Do not write comments in `src/`, tests included. Make the code explain itself with names, small functions, and constants. If the reason is a behavior, add a test that fails without it. Use the guides in this folder only for facts that neither code nor a test can show. Do not use a comment or a guide to excuse a workaround: fix the cause, or tell the reviewer.

The `no-excuses/no-comments` rule of the Oxlint preset allows only:

- **JSDoc on the public API:** the exports of `src/index.ts` and `src/pure.ts`, their members, and the types that they use. Describe what the user gets, not how the code works. Other exports are internal, so JSDoc on them is reported.
- **Tool directives with a reason:** `// oxlint-disable-next-line <rule> -- <reason>`, `// @ts-expect-error: <reason>`, `/* istanbul ignore next -- <reason> */`.
- **Technical explanations with a link** to an issue, a pull request or an RFC. Use them for constraints that code cannot show, for example from React Native, React, or Jest. Write a short explanation next to the code, and add the link. See `bindTimeFunctions()` in `src/helpers/timers.ts` for an example.

## File Layout

Order each file top-down, so it reads from the public API to the details:

1. Exported functions (and their types) first.
2. Then non-exported helpers, in descending order: a helper comes after the functions that call it, and helpers called from it come after it.

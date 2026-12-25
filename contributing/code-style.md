# TypeScript And Code Style

Tooling enforces the style. Run `pnpm lint` and `pnpm format:fix` before you push.

- **Formatting:** oxfmt with single quotes, trailing commas, and sorted imports.
- **Linting:** Oxlint with [`@callstack/oxlint-preset`](https://github.com/callstack/oxlint-preset) (`oxlint.config.mts`), with type-aware rules through `tsrs`. All rules are errors. If a rule does not fit the repo, turn it off in the config, not in many files.

## File Layout

Order each file top-down, so it reads from the public API to the details:

1. Exported functions (and their types) first.
2. Then non-exported helpers, in descending order: a helper comes after the functions that call it, and helpers called from it come after it.

# Build, Validation, And Repo Layout

Run `pnpm install` once, then `pnpm validate` before you push. It runs the same checks as CI: type check, tests, lint, and formatting.

## Commands

| Command                                 | What it does                                                               |
| --------------------------------------- | -------------------------------------------------------------------------- |
| `pnpm test`                             | Run tests                                                                  |
| `pnpm typecheck`                        | Type check                                                                 |
| `pnpm lint`                             | Run Oxlint on `src/`                                                       |
| `pnpm format:check` / `pnpm format:fix` | Check or fix formatting                                                    |
| `pnpm validate`                         | All of the above                                                           |
| `pnpm validate:all`                     | Also validate the examples, website, and generated docs                    |
| `pnpm typecheck:pre-react-19_2`         | Type check on React before 19.2, without the React 19.2 tests (CI)         |
| `pnpm build`                            | Clean `dist/`, then bundle JavaScript and type files with tsdown           |
| `pnpm test:package`                     | Test the built package in `dist/`. Run `pnpm build` first (CI)             |
| `pnpm test:vitest` / `pnpm test:bun`    | Run the tests in Vitest or Bun (CI), see [Vitest and Bun](test-runners.md) |
| `pnpm docs:generate`                    | Regenerate package docs from the website                                   |

## Documentation

Edit docs in `website/docs/`. The `docs/` folder is generated from it and ships to npm for coding agents, so never edit it by hand.

After changing docs, run `pnpm docs:generate` and commit the result together with your `website/` changes. CI fails if they are out of sync.

## Repo layout

- `src/`: library source and tests
- `runners/`: support for Vitest and Bun (beta)
- `package-tests/`: tests of the built package through its public entries
- `docs/`: generated package docs (do not edit)
- `website/`: documentation site
- `examples/`: example Expo apps
- `codemods/`: codemods for upgrading user code
- `contributing/`: these guides
- `refs/`: upstream sources that coding agents clone on demand (gitignored). See [Reference sources](../AGENTS.md#reference-sources).

# Code Assistant Context

`@testing-library/react-native` is a TypeScript/Jest library for testing React Native components with user-focused testing patterns.

- Package manager: `pnpm` (see `packageManager` in `package.json` for the version)
- Common commands:
  - `pnpm test`
  - `pnpm test:ci`
  - `pnpm typecheck`
  - `pnpm lint`
  - `pnpm format:check`
  - `pnpm build`
  - `pnpm validate`
- Contributor guides (shared with human contributors, see also [CONTRIBUTING.md](CONTRIBUTING.md)):
  - [Architecture and API design](contributing/architecture.md)
  - [Build, validation, and repo layout](contributing/build-and-validation.md)
  - [TypeScript and code style](contributing/code-style.md)
  - [Testing conventions](contributing/testing.md)
  - [Native event propagation (bubbling vs direct)](contributing/native-events.md)
  - [Native state for uncontrolled components](contributing/native-state.md)
  - [Event dispatch (`fireEvent` vs `userEvent`)](contributing/event-dispatch.md)
  - [Accessibility model](contributing/accessibility.md)
  - [Async, `act`, and timers](contributing/async-and-timers.md)
  - [Example app regeneration](contributing/example-apps.md)
  - [Dependency updates](contributing/deps-update.md)
  - [Git, releases, and PR workflow](contributing/git-workflow.md)

## Reference sources

`refs/` holds upstream sources as shallow git submodules. Search them to see how upstream implements something (event dispatch, renderer internals, query semantics) instead of guessing or fetching from the web.

- `refs/react-native/`: [facebook/react-native](https://github.com/facebook/react-native) (core components in `packages/react-native/Libraries/`)
- `refs/react/`: [facebook/react](https://github.com/facebook/react) (reconciler and RN renderer in `packages/`). RNTL renders through [`test-renderer`](https://github.com/mdjastrzebski/test-renderer), not the deprecated `react-test-renderer` found here.
- `refs/dom-testing-library/`: [testing-library/dom-testing-library](https://github.com/testing-library/dom-testing-library) (queries, `fireEvent`, `waitFor`)
- `refs/react-testing-library/`: [testing-library/react-testing-library](https://github.com/testing-library/react-testing-library) (`render`, `act` integration)
- `refs/expensify-app/`: [Expensify/App](https://github.com/Expensify/App), about 1,000 test files using this library (`tests/ui/`, `tests/unit/`, `tests/perf-test/`). Use it to see real-world API usage and judge the impact of changes. It is on RNTL v13 (see its `package.json`), so syntax differs from v14: `render` and `fireEvent` are sync there.

Notes:

- `refs/` is read-only. Never edit it or import from it in `src/`.
- Submodules are pinned to fixed commits and can differ from `node_modules/`. For behavior this library runs against, check `node_modules/`.
- Refresh with `git submodule update --remote --depth 1`. Moved refs show as modified pointers in `git status`. Bump them in their own PR, never in unrelated work.
- A fresh clone has empty submodule folders. When you need an upstream source, initialize only that submodule: `git submodule update --init --depth 1 -- refs/<name>`.
- Tooling ignores `refs/` (Jest, Oxlint, oxfmt, `tsc`). Keep it that way when changing configs.

## Agent rules

### Git

- Preserve unrelated changes in the working tree. Stage only the files that belong to your task.
- Before you open a pull request, run `pnpm validate` and follow the [pull request guidelines](contributing/git-workflow.md#pull-requests).

### Comments

Lint reports most comments in `src/`, tests included. Do not delete a comment only to pass lint. Follow [Change or remove a comment](contributing/code-style.md#change-or-remove-a-comment).

### pnpm projects

- The root, `website/`, and each app in `examples/` are separate pnpm projects. Each one has its own `pnpm-lock.yaml` and `pnpm-workspace.yaml`. Do not delete a nested `pnpm-workspace.yaml`: without it, pnpm uses the one from the root.
- When you upgrade pnpm, bump `packageManager` in every `package.json` that has it, then run `pnpm install` in every project (`git ls-files '*pnpm-lock.yaml'`).

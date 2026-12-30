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
  - [Vitest and Bun](contributing/test-runners.md)
  - [Example app regeneration](contributing/example-apps.md)
  - [Dependency updates](contributing/deps-update.md)
  - [Git, releases, and PR workflow](contributing/git-workflow.md)

## Reference sources

When you need to know how upstream implements something (event dispatch, renderer internals, query semantics), read its source instead of guessing. Clone the repo into `refs/` when a task needs it. `refs/` is gitignored, and you may clone into it without asking.

```sh
# Tagged version, for example refs/react-19.3.1
git clone --depth 1 --branch v<version> https://github.com/<owner>/<repo>.git refs/<repo>-<version>

# Default branch
git clone --depth 1 https://github.com/<owner>/<repo>.git refs/<repo>
```

| Repo                                                                                                | Tag            | Use it for                                                                                                                                                                                                       |
| --------------------------------------------------------------------------------------------------- | -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`mdjastrzebski/test-renderer`](https://github.com/mdjastrzebski/test-renderer)                     | `v<version>`   | The renderer RNTL runs on: host element tree, reconciler config                                                                                                                                                  |
| [`facebook/react`](https://github.com/facebook/react)                                               | `v<version>`   | Reconciler, `act`, and RN renderer in `packages/`. Its `react-test-renderer` is deprecated and not used here                                                                                                     |
| [`facebook/react-native`](https://github.com/facebook/react-native)                                 | `v<version>`   | Core components in `packages/react-native/Libraries/`                                                                                                                                                            |
| [`testing-library/dom-testing-library`](https://github.com/testing-library/dom-testing-library)     | default branch | Queries, `fireEvent`, `waitFor`                                                                                                                                                                                  |
| [`testing-library/react-testing-library`](https://github.com/testing-library/react-testing-library) | default branch | `render`, `act` integration                                                                                                                                                                                      |
| [`Expensify/App`](https://github.com/Expensify/App)                                                 | default branch | Real-world usage in about 1,000 test files (`tests/ui/`, `tests/unit/`, `tests/perf-test/`), to judge the impact of changes. Check its RNTL version in `package.json`: in v13, `render` and `fireEvent` are sync |

Notes:

- For `v<version>`, use the version from `devDependencies` in this repo's `package.json`, so the source matches what the tests run against.
- Reuse a folder that already exists. If you need another version, clone it into its own folder next to the old one. For a newer default branch, add the date: `refs/<repo>-<YYYY-MM-DD>`.
- Never delete or overwrite a folder in `refs/`. It can hold local changes, and `git status` in this repo does not show them.
- Clone only the repos the task needs. `react-native`, `react`, and `App` are large.
- Treat `refs/` as read-only, and never import from it in `src/`.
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

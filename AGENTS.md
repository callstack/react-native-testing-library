# Code Assistant Context

`@testing-library/react-native` is a TypeScript/Jest library for testing React Native components with user-focused testing patterns.

> [!IMPORTANT]
> Never run git commands that create commits, push, or modify the index/history. The human stages and commits. See [Agent rules](#agent-rules).

- Package manager: `pnpm` (`pnpm@12.30.1`)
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
- If `refs/` is empty, ask the human to run `git submodule update --init --depth 1`.
- Tooling ignores `refs/` (Jest, Oxlint, oxfmt, `tsc`). Keep it that way when changing configs.

## Agent rules

### Git restrictions

- Never run git commands that create commits, push, or modify the index/history. The human owns these actions.
- Forbidden commands include (non-exhaustive): `git commit`, `git push`, `git add`, `git rm`, `git mv`, `git restore --staged`, `git reset`, `git rebase`, `git merge`, `git cherry-pick`, `git stash`, `git commit --amend`, and `git tag`.
- Read-only inspection is fine: `git status`, `git log`, `git diff`, `git show`, `git blame`.
- When conflicts or staging are involved, resolve file contents in the working tree only, then hand off to the human to stage and commit. Describe the exact commands you would run instead of running them.

### Comments

The lint rule `no-excuses/no-comments` reports most comments in `src/`, tests included. Do not delete a comment only to pass lint. Use the first step that fits:

1. **Noise:** it repeats the code, or is stale. Delete it.
2. **Excuse:** it excuses a hack, or is a `TODO`. Do the work if it is part of your task. Else file an issue, then delete the comment. If you cannot file an issue, list it in the pull request description.
3. **Description:** it says what the code is. Use a better name, a smaller function or a type.
4. **Behavior:** it says how our code must behave. Add a test, then delete the comment.
5. **External fact:** it is a fact from outside our code, and a test cannot show it. Write `// External fact: <text>`, and say what breaks if a person ignores it. For the source of copied code or a value, write `// Ref: <url>`.
6. **Decision:** it explains our own choice. Refer to the issue, pull request or wiki page that has the decision, such as `// Ref: <url>`. If you cannot find one, ask. Do not invent a reference.

- If a useful comment already has a reference, put the reference first: `// Safari drops the event (#12)` becomes `// Ref: #12 Safari drops the event`.
- Do not move the text to a long name, to JSDoc or to a disable comment.
- Do not export an item only to keep its JSDoc.
- Do not run `oxlint --suppress-all`, although Oxlint suggests it. It hides new comments.
- In the pull request description, list each fact that you removed from a comment, and where it is now.

See [Comments](contributing/code-style.md#comments) for the permitted comments.

### pnpm projects

- The root, `website/`, and each app in `examples/` are separate pnpm projects. Each one has its own `pnpm-lock.yaml` and `pnpm-workspace.yaml`. Do not delete a nested `pnpm-workspace.yaml`: without it, pnpm uses the one from the root.
- When you upgrade pnpm, bump `packageManager` in every `package.json` that has it, then run `pnpm install` in every project (`git ls-files '*pnpm-lock.yaml'`).

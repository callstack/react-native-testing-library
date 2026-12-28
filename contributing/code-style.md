# TypeScript And Code Style

Tooling enforces the style. Run `pnpm lint` and `pnpm format:fix` before you push.

- **Formatting:** oxfmt with single quotes, trailing commas, and sorted imports.
- **Linting:** Oxlint with [`@callstack/oxlint-preset`](https://github.com/callstack/oxlint-preset) (`oxlint.config.mts`), with type-aware rules through `tsrs`. All rules are errors. If a rule does not fit the repo, turn it off in the config, not in many files.

## Comments

Make the code explain itself with names, small functions, types and tests. The `no-excuses/no-comments` rule of the Oxlint preset reports comments in `src/`, tests included. It permits only:

- **JSDoc on the public API:** the exports of `src/index.ts` and `src/pure.ts`, their members, and the types that they use. Describe what the user gets, not how the code works. Other exports are internal, so JSDoc on them is reported.
- **`// External fact: <text>`:** a fact from outside our code that a test cannot show, for example how a device, React Native or Jest behaves. Add a link to the source if there is one.
- **`// Ref: <ref>`:** an issue, a decision, documentation, or the source of copied code or a value. Put the link first, then an optional explanation. For a link to code, use a link to a commit.
- **Tool directives with a reason:** `// oxlint-disable-next-line <rule> -- <reason>`, `// @ts-expect-error: <reason>`, `/* istanbul ignore next -- <reason> */`.

`External fact:` and `Ref:` comments have a maximum of 4 lines. Put them next to the code that depends on them, not in a guide. Do not use them to excuse a workaround: fix the cause, or tell the reviewer. Lint checks only the form, so check in the review that each fact is true, comes from outside our code, and is still necessary.

### Change or remove a comment

Do not delete a comment only to pass lint. Use the first step that fits:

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

## File Layout

Order each file top-down, so it reads from the public API to the details:

1. Exported functions (and their types) first.
2. Then non-exported helpers, in descending order: a helper comes after the functions that call it, and helpers called from it come after it.

# Dependency Updates

Choices to keep when updating npm dependencies. Change this page in the pull request that changes the fact, for example one that removes a cap.

## Structural groups

| Group        | Packages                                          | Risk | Notes                                                                  |
| ------------ | ------------------------------------------------- | ---- | ---------------------------------------------------------------------- |
| React Native | `react-native`, `@react-native/*`                 | high | Add the new minor to the version matrix in `ci.yml` and `nightly.yaml` |
| Rendering    | `react`, `test-renderer`                          | high | Keep the peer ranges                                                   |
| Expo SDK     | `expo`, `expo-*`, and the versions that Expo pins | high | Take versions from the SDK, not from npm `latest`                      |

Keep the published `dependencies` and `peerDependencies` ranges when the library still works at their minimum. Refresh the lockfile instead.

## Maintenance

Default delivery is draft PRs, if the maintainer allows commits for the run.

| Group        | Separate PR from | Additional checks      |
| ------------ | ---------------- | ---------------------- |
| React Native | minor            |                        |
| Rendering    | minor            |                        |
| Expo SDK     | major            | Start both apps on web |

## Caps

| Package                       | Cap          | Reason                                                     | End condition                                 |
| ----------------------------- | ------------ | ---------------------------------------------------------- | --------------------------------------------- |
| `@babel/*`                    | `^7`         | `@react-native/babel-preset` depends on Babel 7 plugins    | The preset supports Babel 8                   |
| `typescript` in `examples`    | `^6`         | `typescript-eslint` supports `<6.1.0`                      | `typescript-eslint` supports TypeScript 7     |
| `@types/node`                 | `^24`        | `.nvmrc` has Node 24                                       | `.nvmrc` moves to a later version             |
| `redent`                      | `^3`         | Version 4 is ESM-only, and the package ships CommonJS      | The package ships ESM                         |
| `glob` override in `examples` | `^14`        | It replaces older versions that the Expo tooling asks for  | The Expo tooling no longer needs the override |
| Root `glob`, `minimatch`      | `^14`, `^11` | Overrides for security fixes that Jest 30 does not allow   | Jest allows the fixed versions                |
| `parse5` in `website`         | `^8`         | Override for a security fix that `unhead` 2 does not allow | Rspress uses a later `unhead`                 |

## Example apps

See [Example app regeneration](example-apps.md). Regenerate the apps only for a new Expo SDK. Update dependencies in place within an SDK.

# Version

Applies to: the orchestrator, when a task asks for a version number or release notes.

2.10.6

The only version number in `docs-next/`. Every other note `[[process/versions]]`. Never write another version literal.

`GAME_VERSION` in `sim/version.ts` and the menu wordmark are identifiers in code. Their digits are not restated anywhere in `docs-next/` except this file.

Orchestrator owns this file. Children never write a version number.

## Release

A commit subject is a release action. On a push to the default branch, once `npm test` and `npm run e2e` pass, `.github/workflows/push.yml` builds `dist/` to GitHub Pages, and if the HEAD subject starts with `N.N.N` it tags that version and opens a GitHub Release with generated notes. A version that already has a release is skipped. The workflow reads only the subject: not `GAME_VERSION`, not the wordmark, not `package.json` `version`. A commit whose subject starts with a version number is therefore written only by the orchestrator, in a task that asked for that version.

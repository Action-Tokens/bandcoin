# v0 previews: which app to run

This repo is a monorepo, and one v0 project exists per app. When you are working in v0, find the row for the current v0 project name and follow it. Do not ask the user which app to run, and never run `turbo run dev` (that starts every app).

| v0 project       | Run this only                       | Port | Open preview at |
| ---------------- | ----------------------------------- | ---- | --------------- |
| app-bandcoin     | `pnpm --filter @bandcoin/app dev`    | 3000 | `/`             |
| artist-bandcoin  | `pnpm --filter @bandcoin/artist dev` | 3001 | `/`             |
| ar-bandcoin      | `pnpm --filter @bandcoin/ar dev`     | 3002 | `/map`          |
| studio-bandcoin  | `pnpm --filter @bandcoin/studio dev` | 3102 | `/`             |

If the project name is not in the table, or the environment variable `V0_APP` is set (`app`, `artist`, `ar` or `studio`), use `V0_APP` to pick the row.

Rules for every chat:

1. At the start, `git pull origin main`, then start the one app above and open its preview page on that port. Restart that same app after pulling new commits.
2. Only edit files under that app's folder (`apps/<app>`) and the shared `packages/*` it imports. Do not touch other apps.
3. Sign-in works in the preview pane with email and wallet only. Google and Apple sign-in do not work on v0 preview hosts.
4. The user is not a developer. Explain changes in plain language, and commit and push to `main` only when they ask you to.

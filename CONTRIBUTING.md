# Contributing to D-Axis LMS

Thanks for helping improve D-Axis LMS!

## Before you start
- For bugs, open an issue with steps to reproduce.
- For larger changes or new features, open an issue first so we can agree on the approach.

## Development
1. Fork the repo and create a branch from `main`.
2. `bun install`, copy `.env.example` to `.env.local`, and point it at your own Supabase project.
3. `bun run dev` to run locally.
4. `bun run typecheck` must pass before you open a pull request.

## Guidelines
- Keep every database table tenant-scoped and protected by Row-Level Security.
- Never expose the Supabase service-role key or any gateway secret to the browser (`NEXT_PUBLIC_*`).
- Verify payment-gateway signatures before changing any order, invoice or plan.
- Keep pull requests focused on one change.

By contributing, you agree that your contributions are licensed under the project's AGPL-3.0-or-later license.

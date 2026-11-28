# Issue tracker: Local Markdown

Tickets live in `.scratch/` and are committed, so either PC can pick up the frontier.

- One feature per directory: `.scratch/<feature-slug>/`
- One file per ticket: `.scratch/<feature-slug>/issues/<NN>-<slug>.md`, numbered from `01`
- A `Status:` line near the top: `ready-for-agent`, `in-progress`, `done`
- A `Blocked by:` line. A ticket is on the frontier when every blocker is `done`
- Notes from implementation go at the bottom under `## Comments`
- Hand-off docs go in `.scratch/handoff.md` (not %TEMP%, it doesn't reach the other PC)

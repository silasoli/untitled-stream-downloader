# Untitled Stream Downloader Constitution

## Core Principles

### I. Personal and Local (NON-NEGOTIABLE)

The app is a personal archiving tool that runs only on its user's computer.

- The server MUST listen on the loopback interface only and MUST refuse requests that come from
  another site (a foreign `Host` or `Origin`).
- The app MUST NOT upload, publish, share or redistribute what it downloads.
- It downloads only from projects that the user can open in the browser. It MUST NOT add a way to
  reach a project the user has no access to.
- One download runs at a time, one track after another, with a pause between tracks.

Rationale: a local server that drives a browser is only safe, and only fair to the site and its
artists, when nobody else can use it.

### II. The Human Passes the Challenge (NON-NEGOTIABLE)

- The browser is always visible. When Cloudflare or a login shows up, the app says so on the page
  and waits for the user to solve it in that window.
- The app MUST NOT solve challenges, hide the automation (stealth plugins, forged fingerprints)
  or copy cookies from another browser.

Rationale: getting past a protection is the user's decision and action, never the app's.

### III. Secrets Stay Out of Sight

- Signed audio URLs, their `token`, cookies and `cf_clearance` MUST NOT appear in logs, on the
  page, in error messages, in test fixtures, in issues or in commits.
- The browser's profile and the downloads are never committed.

Rationale: a signed URL or a cookie works for whoever reads it.

### IV. The Right Audio or None

- A saved file MUST hold the audio of the track it is named after. The player's prefetch of the
  next track is never taken for the clicked one, and one audio is never saved under two tracks.
- When the app cannot tell which audio belongs to a track, it saves nothing for it, reports the
  failure with the track's name, and goes on with the next one.
- A run ends with a summary: downloaded, skipped and failed.

Rationale: a wrongly named file is worse than a missing one, because nobody notices it.

### V. Resumable, Safe Files

- Files go to `./downloads/<project>/`, and nothing is written outside `./downloads`.
- Names are valid on Windows: forbidden characters, reserved names, trailing dots and spaces, and
  length are handled, and two tracks with the same title never overwrite each other.
- A file appears under its final name only once complete. An interrupted run leaves nothing that
  the next one would take for a finished track.
- A track whose file already exists is skipped without being downloaded again.

Rationale: long projects get interrupted, and running again has to be enough to finish them.

### VI. Simple Stack

- Two independent npm projects in TypeScript: `downloader-api` (NestJS, Playwright with Chromium)
  and `downloader-app` (React, Vite, TanStack Router and Query, Tailwind, shadcn/ui).
- The API has one module per domain. Only the `untitled` module knows the site (selectors, clicks,
  audio URLs), so a change in the site is fixed in one place.
- No database, login, queue service or deploy. One command builds both and serves everything at
  `http://localhost:3000`.
- Progress reaches the page through Server-Sent Events.
- A new runtime dependency is justified in the plan of the feature that needs it.

Rationale: one person maintains this, the site's changes will be the main source of work,
and the stack is the one the owner already uses in other projects.

### VII. Tested and Green Before Merge

- Every change in behavior ships with tests written from the spec before the code: success,
  failure paths and boundaries.
- Automated tests MUST NOT reach untitled.stream. Browser automation is tested against a local
  fake of the site that also prefetches the next track.
- What only the real site can prove is checked by hand and recorded in the feature's quickstart.
- A change to a Claude Code hook ships with its tests updated.
- A pull request merges only with CI green.

Rationale: with one developer and no QA, the tests are what catches a regression.

## Language

Text the user sees, progress and error messages included, is in Brazilian Portuguese. Code, comments,
commits, specs and pull requests are in English. GitHub issues are in Brazilian Portuguese.

## Development Workflow

- Every change starts from an issue, happens on a branch and reaches `main` through a pull
  request. Only the human changes `main`.
- Branch names and commits follow the patterns in CLAUDE.md, enforced by a hook.
- Features follow the Spec Kit flow: specify, clarify when needed, plan, tasks, then one task at a
  time. Before the pull request, the reviewer agent checks the change against its spec and
  CLAUDE.md.

## Governance

- This constitution overrides every other practice in the repository. CLAUDE.md holds the
  operational detail and MUST NOT contradict it. When they disagree, the same pull request fixes
  one of them.
- Amendments are pull requests that change this file, bump the version and are merged by the human
  owner. The Sync Impact Report is removed before the commit.
- Versioning follows semver. MAJOR is for removing or redefining a principle, MINOR for a new
  principle or section or materially expanded guidance, PATCH for clarifications and wording.
- Compliance: the plan's Constitution Check MUST pass. A violation is justified in the plan's
  Complexity Tracking table, or the plan changes.

**Version**: 1.0.0 | **Ratified**: 2026-12-29 | **Last Amended**: 2026-12-29

# Untitled Stream Downloader Constitution

## Core Principles

### I. Personal and Local (NON-NEGOTIABLE)

The app is a personal archiving tool that runs only on its user's computer.

- The server MUST listen on the loopback interface only and MUST refuse requests that come from
  another site (a foreign `Host` or `Origin`).
- The app MUST NOT upload, publish, share or redistribute what it downloads.
- It downloads only from lists that the user copied from projects they can open in their own browser.
  The page says so, since the app cannot check who made a list. It MUST NOT create links or look for
  projects by itself.
- One download runs at a time, one track after another, with a pause between tracks.

Rationale: a local server that downloads what it is given is only safe, and only fair to the site and
its artists, when nobody else can use it.

### II. The User Opens the Site (NON-NEGOTIABLE)

- The app MUST NOT open or request the site's pages. The user opens the project in their own browser
  and runs the script there. The app requests only the audio links of the list it was given.
- The script that the app offers clicks the project's tracks one at a time, with a pause between them,
  and reads the links that the player loads. It runs only when the user pastes it, can be stopped at
  any moment, and MUST NOT make requests of its own or read cookies.
- The page MUST warn that the script clicks for the user and that running it is their responsibility.
- The app MUST NOT solve verifications, hide what it is (stealth plugins, forged fingerprints or
  headers) or copy cookies from a browser. When the site asks for a verification, it stops and says so.

Rationale: the site refused an automated browser. Running the script in their own session is the user's
decision and action, and nothing in it gets past a verification.

### III. Secrets Stay Out of Sight

- Signed audio URLs, their `token`, cookies and `cf_clearance` MUST NOT appear in logs, on the
  page, in error messages, in files, in test fixtures, in issues or in commits.
- A list of signed URLs passes only through the console of the user's own browser, where the script
  prints it, the clipboard, the local request that starts a download and memory. When the
  download ends, the app keeps in memory only the links of the tracks that the user can still try again,
  until they are no longer needed, the user clears the page, another download starts or the app is
  closed. Its page never shows them.
- The downloads are never committed.

Rationale: a signed URL or a cookie works for whoever reads it.

### IV. The Right Audio or None

- A saved file MUST hold the audio of the track it is named after. The player's prefetch of the
  next track is never taken for the played one, and one audio is never saved under two tracks.
- When the app cannot tell which audio belongs to a track, it saves nothing for it, reports the
  failure with the track's name, and goes on with the next one.
- A run ends with a summary: downloaded, skipped and failed.

Rationale: a wrongly named file is worse than a missing one, because nobody notices it.

### V. Resumable, Safe Files

- Files go to one folder per project, in the place that the user chose, by default `./downloads`. Nothing
  is written outside it.
- Names are valid on Windows: forbidden characters, reserved names, trailing dots and spaces, and
  length are handled, and two tracks with the same title never overwrite each other.
- A file appears under its final name only once complete. An interrupted run leaves nothing that
  the next one would take for a finished track.
- A track whose file already exists is skipped without being downloaded again.

Rationale: long projects get interrupted, and running again has to be enough to finish them.

### VI. Simple Stack

- Two independent npm projects in TypeScript: `downloader-api` (NestJS) and
  `downloader-app` (React, Vite, TanStack Router and Query, Tailwind, shadcn/ui).
- The API has one module per domain. Only the `untitled` module knows the site (the list and its
  audio URLs). In the app, only the script does. A change in the site is fixed in those two places.
- No database, login, queue service or deploy. One command builds both and serves everything at
  `http://localhost:3000`.
- Progress reaches the page through Server-Sent Events.
- A new runtime dependency is justified in the plan of the feature that needs it.

Rationale: one person maintains this, the site's changes will be the main source of work,
and the stack is the one the owner already uses in other projects.

### VII. Tested and Green Before Merge

- Every change in behavior ships with tests written from the spec before the code: success,
  failure paths and boundaries.
- Automated tests MUST NOT reach untitled.stream. Downloads are tested against a local fake of
  the audio server, and the script against a fake of the page that also prefetches the next track.
- What only the real site can prove is checked by hand and recorded in the feature's quickstart.
- A change to a Claude Code hook ships with its tests updated.
- A pull request merges only with CI green.

Rationale: with one developer and no QA, the tests are what catches a regression.

## Language

Text the user sees, progress and error messages included, is in Brazilian Portuguese, except what the
script prints in the console, which is in English. Code, comments,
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

**Version**: 4.0.0 | **Ratified**: 2026-12-29 | **Last Amended**: 2026-12-29

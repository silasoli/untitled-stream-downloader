# Implementation Plan: Project Download

**Branch**: `feat/1-project-download` | **Date**: 2026-12-29 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/001-project-download/spec.md`, as revised on 2026-12-29

## Summary

The user runs a script in the console of their own browser, on the project's page. The script clicks the
tracks, links each loaded audio to its track by file name and prints a list. The user pastes it on
the app's page, which joins the lists of the same project. Once no track is missing, the API downloads each track with Node's `fetch` into the project's folder, while
the page follows the run over Server-Sent Events. The app never opens the site.

## Technical Context

**Language/Version**: TypeScript 5.7 on Node.js 22. The script is plain JavaScript

**Primary Dependencies**: NestJS 11 and RxJS in the API; React 19, Vite 7, TanStack Router and Query,
Tailwind 4 and shadcn/ui in the app. Nothing is added, and Playwright is removed

**Storage**: files in the place the user chooses, by default `./downloads`, which the browser remembers
(T066, T067); the run and its links in memory

**Testing**: Jest and Supertest in the API, with a fake audio server; Vitest, jsdom and Testing Library
in the app, for the page and the script

**Target Platform**: the user's computer, Windows first. CI runs the tests on Linux

**Project Type**: web application, two independent npm projects

**Performance Goals**: a change reaches the page within 1 second

**Constraints**: loopback only; one run at a time, one track after another, 2 seconds between two
downloads; no link on the page, in the log, in errors or on disk; requests only to the audio server

**Scale/Scope**: one user, one page, projects of dozens of tracks

## Constitution Check

*It passes against version 4.0.0 of `.specify/memory/constitution.md`. Version 2.0.0 was drafted with this
plan. The owner changed principles II and III on 2026-12-29, when their own script, which clicks the
tracks, took the place of the one of T051.*

| Principle | How the design meets it |
| --- | --- |
| I. Personal and Local | Listens on `127.0.0.1`, refuses a foreign `Host` or `Origin`, one run at a time with a pause. The steps say to use only one's own lists |
| II. The User Opens the Site | No page of the site is opened or requested. The script clicks the tracks in the user's own browser, when they run it, and the page warns about it. A verification ends the run |
| III. Secrets Stay Out of Sight | Links live in the user's console, the clipboard, the request and memory. The field never receives the pasted text. Raw exceptions are dropped. A test searches the stream, the errors, the output and the folder for the fake's token |
| IV. The Right Audio or None | Match by file name in the script and again in the API; no match means `UNT-004` and nothing saved |
| V. Resumable, Safe Files | `.part` and rename, names valid on Windows and unique, folder recognized by the project's id |
| VI. Simple Stack | One module per domain, one runtime dependency less |
| VII. Tested and Green | Tests before the code, fake audio server, script tested as text, manual checks in the quickstart |

### What changes in the constitution

Version 3.0.0 then lets the script click the tracks (II) and print the list in the user's console (III).
Version 3.1.0 lets the app keep, in memory, the links of the tracks that the user can try again (III, T062).
Version 4.0.0 lets the user choose where to save (V, T066), since other people will run the project.

| Principle | 1.0.0 | 2.0.0 |
| --- | --- | --- |
| I | Downloads only projects the user can open | The same intent, for lists: only the user's own, said on the page, since the app cannot check it |
| II | Visible browser, the user solves the verification in it | The app does not open the site. The script only reads, and playing tracks is up to the user. Still nothing that solves, hides or copies cookies |
| III | Links never on the page | Links may pass through the clipboard, the start request and memory, never visible nor stored |
| VI | Playwright with Chromium | Removed. The script lives in the app, and `untitled` checks lists and links |
| VII | Tests against a fake of the site | Tests against a fake audio server and a fake page data |

## Project Structure

### Documentation (this feature)

```text
specs/001-project-download/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/downloads.md
├── contracts/project-list.md
├── checklists/requirements.md
└── tasks.md             # rewritten by /speckit-tasks
```

### Source Code (repository root)

```text
downloader-api/
├── src/
│   ├── configure-app.ts                 # + JSON limit of 2 MB, body errors as DWN-001
│   ├── common/                          # done: COM-001, AppError, local-only middleware
│   ├── downloads/
│   │   ├── downloads.module.ts
│   │   ├── controllers/downloads.controller.ts   # POST and the stream
│   │   ├── services/downloads.service.ts         # one run at a time, prepares the folder, starts the runner
│   │   ├── services/run-state.service.ts         # the run, its changes and its log
│   │   ├── services/download-runner.service.ts   # the job, from the first track to the summary
│   │   ├── services/project-folder.service.ts    # folder by id, names, .part and rename
│   │   ├── utils/file-names.ts                   # done: valid and unique names
│   │   ├── dto/run.dto.ts
│   │   └── constants/downloads.errors.ts, downloads.messages.ts, downloads.options.ts
│   └── untitled/
│       ├── untitled.module.ts
│       ├── services/audio.service.ts             # a track's link -> its MP3
│       ├── utils/project-list.ts                 # unknown body -> list, or null
│       ├── utils/audio-link.ts                   # right address, right file, expiry
│       ├── utils/mp3.ts                          # done
│       ├── dto/project-list.dto.ts
│       └── constants/untitled.errors.ts, untitled.options.ts
└── tests/
    ├── unit/                            # mirrors src/
    └── integration/
        ├── support/fake-audio-server.ts
        ├── untitled/, downloads/
        └── common/local-only.int.spec.ts

downloader-app/src/
├── lib/
│   ├── api.ts, run.ts                   # request, types of the contract
│   ├── list-script.js                   # what "Copiar script" copies
│   └── project-list.ts                  # pasted text -> list, or the message to show
└── routes/
    ├── index.tsx                        # the page
    ├── useStartDownload.ts              # POST
    ├── useDownloadRun.ts                # the stream and the connection's state
    └── -components/                     # form, steps, notice, progress, summary, tracks, log
```

**Structure Decision**: the two existing projects, with the modules CLAUDE.md names. `untitled` stays the
only one that knows the site in the API: it checks a list, checks a link and downloads an audio, and
`downloads` never reads an address. The script is in the app because the page is what offers it; the
two sides meet in `contracts/project-list.md`.

### What happens to the finished code

| Task of the first version | Now |
| --- | --- |
| T002 local-only, T003 file names | Kept as they are |
| T004 run state | Adjusted: no `opening`, `waiting`, `failed-to-open` or `url`; tracks settled at the start |
| T005 parsers | `mp3.ts` kept. `project-url.ts` and `page-data.ts` removed |
| T001 fake site, T006 signed URLs, T007 and T008 session | Removed, with Playwright. The switches of the fake's audio move to the fake audio server |

### Points that need care

- `POST` prepares the folder before answering, so the "one run at a time" lock is taken before the first
  `await`. Otherwise two quick requests could both pass.
- Only the API knows which tracks are saved, so it decides whether a list is complete, before it creates
  the folder. The page only joins lists and shows the message it gets.
- An expired link at the start counts as missing. One that expires during the run fails its track.
- The 2 seconds of pause count only between two tracks that make a request.
- `CLAUDE.md` (commands, pitfalls and decisions about the browser and Cloudflare), `README.md` (Chromium
  setup), `.github/workflows/main.yml` (the job that installs Chromium) and issue #1 change with the code.
- `.browser-profile/` may still exist on the user's computer, with cookies. It is ignored by Git until
  the user deletes it.

## Complexity Tracking

No violation to justify.

# Implementation Plan: Project Download

**Branch**: `feat/1-project-download` | **Date**: 2026-12-29 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/001-project-download/spec.md`

## Summary

The user pastes a project's URL and the API opens it in a visible Chromium, reads the track list,
selects each track and saves its audio in the project's folder, while the page follows the run over
Server-Sent Events. The page's own data says which audio file belongs to each track, so a signed URL
is matched by file name and never by time: the prefetch stops being a risk and becomes a shortcut.

## Technical Context

**Language/Version**: TypeScript 5.7 on Node.js 22

**Primary Dependencies**: NestJS 11, Playwright 1.66 (Chromium) and RxJS in the API; React 19, Vite
7, TanStack Router and Query, Tailwind 4 and shadcn/ui in the app. All already installed: this
feature adds no dependency.

**Storage**: files in `./downloads`, the browser's session in `./.browser-profile`, the run in memory

**Testing**: Jest and Supertest in the API, with a local fake site and headless Chromium in the
integration tests; Vitest and Testing Library in the app

**Target Platform**: the user's Windows computer. CI runs the tests on Linux

**Project Type**: web application, two independent npm projects

**Performance Goals**: a change reaches the page within 1 second; a verification is noticed within 5

**Constraints**: loopback only; visible browser; one run at a time, one track after another, 2
seconds between two tracks that need the site; no secret in the page, log or errors

**Scale/Scope**: one user, one page, projects of dozens of tracks

## Constitution Check

*Checked before the research and again after the design: passes, with no violation to justify.*

| Principle | How the design meets it |
| --- | --- |
| I. Personal and Local | Listens on `127.0.0.1`, refuses a foreign `Host` or `Origin`, one run at a time with a pause. It opens only what the user's browser opens |
| II. The Human Passes the Challenge | Visible browser, no stealth, no cookies from elsewhere. The run waits, with no limit, and `headless` exists only in the tests' providers |
| III. Secrets Stay Out of Sight | Signed URLs never leave the `untitled` module. Raw exceptions become catalog errors and are not logged. A test searches the stream and the log for the fake's token |
| IV. The Right Audio or None | Match by file name; no match means `UNT-004` and nothing saved |
| V. Resumable, Safe Files | `.part` and rename, names valid on Windows and unique, folder recognized by the project's id |
| VI. Simple Stack | One module per domain, only `untitled` knows the site, no new dependency |
| VII. Tested and Green | Tests before the code, fake site with prefetch, manual checks in the quickstart |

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
├── checklists/requirements.md
└── tasks.md             # created by /speckit-tasks
```

### Source Code (repository root)

```text
downloader-api/
├── src/
│   ├── main.ts                          # uses configureApp
│   ├── configure-app.ts                 # prefix, local-only middleware, static page
│   ├── common/
│   │   ├── constants/server.ts          # + allowed hosts
│   │   ├── constants/common.errors.ts   # COM-001
│   │   ├── errors/app.error.ts          # { id, message, status }
│   │   └── middleware/local-only.middleware.ts
│   ├── downloads/
│   │   ├── downloads.module.ts
│   │   ├── controllers/downloads.controller.ts   # POST and the stream
│   │   ├── services/downloads.service.ts         # one run at a time, starts the runner
│   │   ├── services/run-state.service.ts         # the run, its changes and its log
│   │   ├── services/download-runner.service.ts   # the job, from opening to the summary
│   │   ├── services/project-folder.service.ts    # folder by id, skip, .part and rename
│   │   ├── utils/file-names.ts                   # valid and unique names
│   │   ├── dto/start-download.dto.ts, run.dto.ts
│   │   └── constants/downloads.errors.ts, downloads.messages.ts, downloads.options.ts
│   └── untitled/
│       ├── untitled.module.ts
│       ├── services/untitled.service.ts          # opens a project, returns a session
│       ├── services/project-session.ts           # tracks, audio of a track, waiting, closing
│       ├── services/signed-urls.ts               # file name -> signed URL
│       ├── utils/project-url.ts, page-data.ts, mp3.ts
│       ├── dto/project.dto.ts
│       └── constants/untitled.errors.ts, untitled.site.ts, untitled.options.ts
└── tests/
    ├── unit/                            # mirrors src/
    └── integration/
        ├── support/fake-site.ts
        ├── untitled/, downloads/
        └── common/local-only.int.spec.ts

downloader-app/src/
├── lib/api.ts, lib/run.ts               # request, types of the contract
└── routes/
    ├── index.tsx                        # the page
    ├── useStartDownload.ts              # POST
    ├── useDownloadRun.ts                # the stream and the connection's state
    └── -components/                     # form, notice, progress, summary, tracks, log
```

**Structure Decision**: the two existing projects, with the modules CLAUDE.md names. `downloads`
asks `untitled` for a session with four operations (read the project, get a track's audio, know when
it waits for the user, close), and never sees a selector or a signed URL. The leading `-` keeps
`-components` out of the router's generated tree.

## Complexity Tracking

No violation to justify.

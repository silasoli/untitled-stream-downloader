# Implementation Plan: Online Version

**Branch**: `feat/9-online-version` | **Date**: 2027-01-01 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/002-online-version/spec.md`

## Summary

A second build of the page that already exists, hosted at Vercel. The visitor's page keeps the list, runs the download
and builds the `.zip`. One small function passes each audio on, since the browser may not read it from the site. The local
app and its API do not change in behavior.

## Technical Context

**Language/Version**: TypeScript 5.7, in the browser and in a Vercel function on Node.js

**Primary Dependencies**: the ones of `downloader-app`, plus `client-zip` 2 for the `.zip` ([research](research.md), section 5)

**Storage**: none on the server. In the browser, memory only, and the theme in `localStorage`

**Testing**: Vitest, with a fake audio server behind the real function, called without a network between the two

**Target Platform**: current desktop browsers, usable on a phone. Vercel's free plan

**Project Type**: web application. The two npm projects stay two

**Performance Goals**: a change on the page within 1 second

**Constraints**: streamed audio, 300 s per request, 10 GB of traffic a month, 300 MB of audio per `.zip`, no secret in a
log, one track at a time per page with 2 seconds between two

**Scale/Scope**: a handful of visitors at once, projects from dozens to hundreds of tracks

## Constitution Check

*Version 4.0.0 does not allow this feature. The check passes only against version 5.0.0, drafted below. The owner has to
approve it, and the first task writes it, before any code.*

| Principle | How the design meets 5.0.0 |
| --- | --- |
| I. Personal | The local server does not change. The function answers only its own page, passes on only links of the audio server, and keeps nothing |
| II. The User Opens the Site | Same script, same steps, same warning. A verification ends the run |
| III. Secrets Stay Out of Sight | One link at a time, in the body of a `POST`. No console, no exception kept. A test searches answers, page and console for the fake's token |
| IV. The Right Audio or None | The page matches link and file by name, checks the size and the format, and only then adds the track |
| V. Safe Files | Same names as the local app, unique across the parts. Only complete tracks enter a `.zip` |
| VI. Simple Stack | No new project, no database, no login. One dependency, justified in the research. The function is the only thing deployed beside the page |
| VII. Tested and Green | Tests before the code, and the online build in the CI |

### Draft of version 5.0.0

MAJOR, since principle I is redefined.

| Principle | 4.0.0 | 5.0.0 |
| --- | --- | --- |
| I | "Personal and Local": runs only on the user's computer, one download at a time | "Personal": the local app stays as it is. The online version may answer anyone, only from its own page, and passes an audio only to the visitor who sent its link. It keeps and shares nothing. One download at a time per page |
| III | Links may be in the clipboard, the local request and memory | Also in the request that the online page makes for one track, and in the function's memory while it answers |
| IV | The summary has downloaded, skipped and failed | Skipped only where files can be skipped |
| V | One folder per project, resumable | These rules are for the local app. Online, a `.zip` with the same rules for names, only whole tracks, and no resuming |
| VI | No deploy, Server-Sent Events, only `untitled` and the script know the site | The online version is the only deploy. Its progress never leaves the page. In the app, the script and `src/lib/site/` know the site |

CLAUDE.md, `README.md` and `README.pt-BR.md` say that the app runs only on the user's computer, and change too.

## Project Structure

### Documentation (this feature)

```text
specs/002-online-version/
├── spec.md, plan.md, research.md, data-model.md, quickstart.md
├── contracts/audio.md
├── checklists/requirements.md
└── tasks.md             # written by /speckit-tasks
```

### Source Code (repository root)

```text
downloader-app/
├── api/audio.ts                     # the function: only exports POST
├── vercel.json                      # build:online, 300 s, cancellation
├── vite.config.ts, package.json     # + the online mode and build:online
└── src/
    ├── lib/
    │   ├── version.ts               # IS_ONLINE, set at build time
    │   ├── run.ts                   # + zip
    │   ├── site/                    # what the page and the function know about the site
    │   │   ├── audio-link.ts        # right address, right file, expiry
    │   │   └── mp3.ts
    │   └── online/
    │       ├── audio-handler.ts     # the function's code, with the audio server given to it
    │       ├── fetch-audio.ts       # a link -> a Blob, or an error of the contract
    │       ├── file-names.ts        # the rules of the local app
    │       ├── settle-tracks.ts     # which tracks are ready, missing or not identified
    │       ├── online-errors.ts     # ids and messages, as CLAUDE.md asks of every error (added in T008)
    │       ├── online-run.ts        # the run: one track at a time, new tries, cancel
    │       ├── zip-parts.ts         # the parts, their names and limit
    │       └── save-file.ts         # hands a Blob to the browser
    └── routes/
        ├── index.tsx                # the page, for both versions
        ├── useDownloader.ts         # picks one of the two below
        ├── useLocalDownloader.ts    # the hooks of today, joined
        ├── usePlace.ts              # "Salvar em", which only the local app has
        ├── useOnlineDownloader.ts   # online-run.ts for React, and the browser's question on leaving
        └── -components/             # + file-name-field, online-notice, discard-question, zip-actions
```

Tests stay next to each file, as in the rest of the app. `downloader-api` has no change.

**Structure Decision**: one page and two downloaders with the same shape: `run`, `isOffline`, `start`, `retry` and
`clear`. The components stop calling the API by themselves, and get these from the page. That refactor comes first, with
the tests of 001 as its safety net, and changes nothing that the user sees.

### Points that need care

- The order of the work is: the constitution, the refactor, then the online version. Check 1 of the quickstart came before
  the refactor, but the owner postponed it to T022 on 2027-01-01 (T004). It passed on 2027-01-02, before T013. The risk: if it fails, the way the page gets an
  audio changes after it was built (research.md section 1).
- `api/audio.ts` imports from `src/`. Its imports need the `.js` ending, because Vercel runs it as an ES module. The
  preview of 2027-01-01 proved it: the function ran and refused an invalid link.
- The names come from the whole list, not from the chosen tracks, as in the local app.
- Cancelling has to abort the request and the pause, and a late answer must not touch a run that was dropped.
- The browser's question on leaving is on only when FR-015 asks for it: an unneeded one keeps the page from being
  restored when the visitor comes back.
- The address of a `Blob` is released only some time after the click, or the download may fail.
- The local build must not hold the online code, and the other way around: a check in the CI looks for `/api/audio` in the
  local build and for `/api/downloads` in the online one.
- The CI's comment that there is no deploy is no longer true.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
| --- | --- | --- |
| The rules for names, links, MP3 and the run exist twice, in the API and in the app | The server may not know the list (FR-008), so the page has to apply them | A shared package is ruled out by CLAUDE.md, and sending the list to the server breaks FR-008 |

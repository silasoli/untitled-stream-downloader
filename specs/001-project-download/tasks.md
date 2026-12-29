# Tasks: Project Download

**Input**: Design documents from `/specs/001-project-download/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/downloads.md](contracts/downloads.md)

**Tests**: required by constitution VII. Each task writes its tests from the spec first, sees them fail, then implements until they pass, in one commit. API tests mirror `src/` in `downloader-api/tests/unit` and `downloader-api/tests/integration`. App tests sit next to the file, as `*.test.ts(x)`.

**Organization**: grouped by user story, in priority order.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: touches other files than its neighbors and depends on no unfinished task
- **[Story]**: the user story the task belongs to

## Phase 1: Setup

**Purpose**: the fake site every browser test needs

- [X] T001 Create the fake site in `downloader-api/tests/integration/support/fake-site.ts` as research.md section 9 describes (page data, rows, signing address with the prefetch of the next track, one distinct MP3-like body per track, a recognizable fake token, and the switches for each failure, verification and login), with `downloader-api/tests/integration/support/fake-site.int.spec.ts` proving in headless Chromium that a click signs the clicked track and the next one, and that a prefetched track is not signed again

---

## Phase 2: Foundational

**Purpose**: what every story stands on

- [X] T002 Refuse requests from other sites: `AppError` in `downloader-api/src/common/errors/app.error.ts`, `COM-001` in `downloader-api/src/common/constants/common.errors.ts`, allowed hosts in `downloader-api/src/common/constants/server.ts`, the middleware in `downloader-api/src/common/middleware/local-only.middleware.ts` (research.md section 6), and `downloader-api/src/configure-app.ts` used by `downloader-api/src/main.ts`, so that `npm start` serves the page at `http://localhost:3000` (FR-001); test `Host` and `Origin`, on the API and on the static page, in `downloader-api/tests/integration/common/local-only.int.spec.ts` (FR-005)
- [X] T003 [P] Create the valid and unique names of folders and files in `downloader-api/src/downloads/utils/file-names.ts`, giving back the names of an earlier run before naming new tracks (research.md section 7, data-model.md "Naming the tracks", FR-014 and the spec's edge cases on titles)
- [X] T004 [P] Create the run and its changes in `downloader-api/src/downloads/services/run-state.service.ts`, `downloader-api/src/downloads/dto/run.dto.ts` and `downloader-api/src/downloads/constants/downloads.messages.ts`: the transitions of data-model.md `Run.state` and `Track.state`, `Run.url`, `Run.project`, `Run.folder`, `Run.tracks`, `Run.counts`, `Run.error`, `Run.log`, `Track.position`, `Track.title`, `Track.reason`, `LogEntry.time` and `LogEntry.text` as data-model.md defines them, the texts of the spec's log table, the summary's singular and plural, and an observable that emits the whole run on every change

**Checkpoint**: names, state and the local-only rule are ready

---

## Phase 3: User Story 1 - Archive a whole project (Priority: P1) 🎯 MVP

**Goal**: paste a URL, press the button and get every track saved with its own audio

**Independent Test**: download a project from the fake site, which prefetches, and compare each file with the fake's audio for the track of that name

- [ ] T005 [P] [US1] Create the site's pure parsers in `downloader-api/src/untitled/utils/project-url.ts` (FR-003, data-model.md `Run.url`), `downloader-api/src/untitled/utils/page-data.ts` (track list with each audio's file name, tolerant to missing data) and `downloader-api/src/untitled/utils/mp3.ts` (research.md sections 1 to 3)
- [ ] T006 [P] [US1] Create the map from file name to signed URL, with the wait of up to 30 s for a given file, in `downloader-api/src/untitled/services/signed-urls.ts` (research.md section 2); test that a file of another track never answers the wait
- [ ] T007 [US1] Open a project in `downloader-api/src/untitled/services/untitled.service.ts` and `downloader-api/src/untitled/services/project-session.ts`, with `downloader-api/src/untitled/untitled.module.ts`, `downloader-api/src/untitled/dto/project.dto.ts` and `downloader-api/src/untitled/constants/` (errors `UNT-001` to `UNT-007`, site addresses and selectors, injectable options): visible persistent browser, name and tracks in order, rows that need scrolling, `UNT-001`, `UNT-002`, `UNT-003` and closing; test against the fake site in `downloader-api/tests/integration/untitled/open-project.int.spec.ts`, and test that the default options keep the browser visible (FR-006, FR-011)
- [ ] T008 [US1] Get a track's audio in `downloader-api/src/untitled/services/project-session.ts`: click, match by file name, prefetched track, download with `Origin` and `Referer`, checks of size and format, `UNT-004`, `UNT-006` and `UNT-007`, two tracks with the same file (the first keeps it, the other fails with `UNT-004` and nothing is saved for it), no raw exception logged; test in `downloader-api/tests/integration/untitled/track-audio.int.spec.ts` (research.md sections 2 and 3, FR-008, FR-009)
- [ ] T009 [P] [US1] Pick the project's folder by its id and keep the tracks' names in the folder's id file, save a track through `.part` and rename, never outside the downloads folder, with `DWN-003` when it cannot write, in `downloader-api/src/downloads/services/project-folder.service.ts`, `downloader-api/src/downloads/constants/downloads.errors.ts` and `downloader-api/src/downloads/constants/downloads.options.ts` (data-model.md "Files", "Naming the tracks" and "Picking the folder", FR-013, FR-016, FR-024)
- [ ] T010 [US1] Run the job in `downloader-api/src/downloads/services/download-runner.service.ts`: open, name every file, one track after another with 2 s between tracks that need the site, a failed track does not stop the others, `DWN-003` ends the run with the rest failed, the browser always closes, unexpected exceptions become catalog errors (FR-007, FR-010, data-model.md "Errors")
- [ ] T011 [US1] Expose the contract in `downloader-api/src/downloads/controllers/downloads.controller.ts`, `downloader-api/src/downloads/services/downloads.service.ts`, `downloader-api/src/downloads/dto/start-download.dto.ts` and `downloader-api/src/downloads/downloads.module.ts`, imported by `downloader-api/src/app.module.ts`: `POST /api/downloads` with `202`, `400` and `409`, and the event stream with `run` and `ping` (contracts/downloads.md, FR-004)
- [ ] T012 [US1] Prove the story through HTTP in `downloader-api/tests/integration/downloads/archive-project.int.spec.ts`: acceptance scenarios 1 to 6 of US1, a project whose tracks share a title, two tracks with the same audio, and no fake token in the stream, the errors or the console (FR-008, FR-022, SC-002, SC-006)
- [ ] T013 [P] [US1] Create the contract's types in `downloader-app/src/lib/run.ts`, the request in `downloader-app/src/lib/api.ts`, `downloader-app/src/routes/useStartDownload.ts` and `downloader-app/src/routes/useDownloadRun.ts` with the stream's current run (contracts/downloads.md)
- [ ] T014 [US1] Build the title, the form and the error below the field in `downloader-app/src/routes/-components/download-form.tsx` and `downloader-app/src/routes/index.tsx`: "Baixando..." and disabled during a run, the URL kept after it and after a reload, the messages of `POST` and of a run that could not open, "Abrindo o projeto..." (spec "Page and Messages", items 1 and 2, FR-002, FR-023, SC-001)

**Checkpoint**: `npm start` archives a project from the page

---

## Phase 4: User Story 2 - Follow the download (Priority: P2)

**Goal**: name, count, bar, tracks, summary and log, live

**Independent Test**: feed the page a run with one skipped and one failed track, step by step, and check what it shows until the summary

- [ ] T015 [P] [US2] Build the project's name, the "4 de 12" count and the bar in `downloader-app/src/routes/-components/run-progress.tsx` (FR-017, item 4 of "Page and Messages")
- [ ] T016 [P] [US2] Build the track list, with an icon and a word per state and the reason of a failure, in `downloader-app/src/routes/-components/track-list.tsx` (FR-018, item 6)
- [ ] T017 [P] [US2] Build the summary, with the three counts in singular and plural, the folder's path and the reason of an early end, in `downloader-app/src/routes/-components/run-summary.tsx` (FR-019, item 5)
- [ ] T018 [P] [US2] Build "Ver log", collapsed, live and following the newest entry, in `downloader-app/src/routes/-components/run-log.tsx` (FR-020, item 7)
- [ ] T019 [US2] Put the four parts on the page in `downloader-app/src/routes/index.tsx` as the spec's state table says, and test every state of that table and its Portuguese texts in `downloader-app/src/routes/index.test.tsx` (FR-023)
- [ ] T020 [US2] Show the lost contact in `downloader-app/src/routes/-components/notice.tsx`, driven by `downloader-app/src/routes/useDownloadRun.ts`, with the last known state still visible until the stream is back (item 3)
- [ ] T021 [US2] Prove the stream in `downloader-api/tests/integration/downloads/follow-download.int.spec.ts`: "0 de N" with every track queued first, each change within 1 s, a second connection that gets the current run at once, and counts that add up to the total (US2 scenarios 1 to 5, FR-021, SC-004, SC-005)

**Checkpoint**: the user follows a run from start to summary

---

## Phase 5: User Story 3 - Resume an interrupted download (Priority: P2)

**Goal**: submitting the same URL again downloads only what is missing

**Independent Test**: stop a run halfway, run it again and check that finished files were not requested again and no partial file was taken for a finished one

- [ ] T022 [US3] Skip a track whose file exists, with no click and no pause, in `downloader-api/src/downloads/services/project-folder.service.ts` and `downloader-api/src/downloads/services/download-runner.service.ts` (FR-015)
- [ ] T023 [US3] End the run when the browser is closed, with `UNT-005`, in `downloader-api/src/untitled/services/project-session.ts` and `downloader-api/src/downloads/services/download-runner.service.ts`: before the tracks are read it could not open, after that the rest fails and the summary appears; close the browser when the app stops, in `downloader-api/src/main.ts` and `downloader-api/src/downloads/services/downloads.service.ts`
- [ ] T024 [US3] Prove the story in `downloader-api/tests/integration/downloads/resume-download.int.spec.ts`: scenarios 1 to 3 of US3, a leftover `.part`, a run resumed after the browser was closed, two tracks with the same title that changed places between runs, and a second project with the same name in its own folder (SC-003, FR-024)

**Checkpoint**: running again is enough to finish a project

---

## Phase 6: User Story 4 - Pass a verification by hand (Priority: P3)

**Goal**: the page says that the site needs the user, and the run goes on by itself afterwards

**Independent Test**: the fake site shows a verification, the notice appears, it is cleared, and the run continues

- [ ] T025 [US4] Notice a verification or a login while the project opens and wait with no limit, in `downloader-api/src/untitled/services/project-session.ts` and `downloader-api/src/downloads/services/download-runner.service.ts`: `waiting` within 5 s, back to the previous state once the rows appear, time waited not counted in the 30 s, browser closed while waiting; test in `downloader-api/tests/integration/untitled/verification.int.spec.ts` (research.md section 4, FR-012)
- [ ] T026 [US4] Notice a verification on a signing request, reload the project so the user sees it, and select the same track again with a fresh 30 s, in `downloader-api/src/untitled/services/project-session.ts`, tested in `downloader-api/tests/integration/untitled/verification.int.spec.ts`
- [ ] T027 [US4] Show the verification notice in `downloader-app/src/routes/-components/notice.tsx` and `downloader-app/src/routes/index.tsx` while the run is `waiting`, with the progress below it (item 3)

**Checkpoint**: all stories work on the fake site

---

## Phase 7: Polish

- [ ] T028 [P] Say how to download, resume and pass a verification, and what is kept in `.browser-profile`, in `README.md`
- [ ] T029 Run the manual checks of `specs/001-project-download/quickstart.md` with the user on the real site, starting the app in the Terminal panel, and record the date and result of each one in that file

---

## Dependencies & Execution Order

- T001 → T007. T002 → T011. T003 and T004 → T010.
- US1: T005 and T006 → T007 → T008 → T010; T009 → T010 → T011 → T012. T013 → T014.
- US2 needs T011 and T014. T015 to T018 → T019 → T020. T021 needs only T011.
- US3 needs T012. T022 and T023 → T024.
- US4 needs T010; T025 → T026; T027 needs T020.
- T029 comes last.

`/next-task` takes the tasks in order, one at a time. [P] only says which ones do not depend on each other.

## Parallel Example

```text
US1: T005, T006 and T009 touch different files, and T013 only needs the contract
US2: T015, T016, T017 and T018 are one component each
```

## Implementation Strategy

- **MVP**: phases 1 to 3. The user archives a project, with the form and its errors on the page.
- Then US2 (follow), US3 (resume) and US4 (verification), each one usable on its own.
- After T029, the `reviewer` subagent compares the diff with the spec, and the pull request opens.

# Tasks: Project Download

**Input**: Design documents from `/specs/001-project-download/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/downloads.md](contracts/downloads.md), [contracts/project-list.md](contracts/project-list.md)

**Tests**: required by constitution VII. Each task writes its tests from the spec first, sees them fail, then implements until they pass, in one commit. API tests mirror `src/` in `downloader-api/tests/unit` and `downloader-api/tests/integration`. App tests sit next to the file, as `*.test.ts(x)`.

**Organization**: grouped by user story, in priority order.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: touches other files than its neighbors and depends on no unfinished task
- **[Story]**: the user story the task belongs to

## Phase 0: First version

**Purpose**: a record of what was built for the automated browser. The pending tasks T009 to T029 of that version were dropped, and their numbers are not reused. "What happens to the finished code" in plan.md says what stays

- [X] T001 Fake site for the browser tests (removed by T030)
- [X] T002 Refuse requests from other sites, in `downloader-api/src/common/`, on top of the single command that builds and serves the app, which already existed (FR-001, FR-005)
- [X] T003 Valid and unique names of folders and files, in `downloader-api/src/downloads/utils/file-names.ts`
- [X] T004 The run and its changes, in `downloader-api/src/downloads/services/run-state.service.ts` (adjusted by T032)
- [X] T005 The site's parsers, in `downloader-api/src/untitled/utils/` (only `mp3.ts` stays)
- [X] T006 Map from file name to signed URL (removed by T030)
- [X] T007 Open a project in the browser (removed by T030)
- [X] T008 Get a track's audio through the browser (removed by T030)

---

## Phase 1: Setup

**Purpose**: leave the automated browser behind and have a server to test against

- [X] T030 Remove the automated browser: `playwright` from `downloader-api/package.json`, `downloader-api/src/untitled/` except `utils/mp3.ts` and `constants/untitled.errors.ts`, its tests except `mp3.unit.spec.ts`, and `downloader-api/tests/integration/support/`; the Chromium steps of `.github/workflows/main.yml` (the job keeps running the integration tests, under another name) and of `README.md`; the commands, pitfalls and decisions about the browser and Cloudflare in `CLAUDE.md`, replaced by the rules of constitution II and III. `.browser-profile/` stays in `.gitignore`. No new tests: the remaining ones, the type check, the linter and the build pass
- [X] T031 Create the fake audio server in `downloader-api/tests/integration/support/fake-audio-server.ts` (research.md section 8): signed addresses like the site's, with a recognizable fake token that carries an expiry, one distinct MP3-like body per track, a record of the requests, and the switches for each failure, a redirect and a verification; prove each one in `downloader-api/tests/integration/support/fake-audio-server.int.spec.ts`

---

## Phase 2: Foundational

**Purpose**: what every story stands on

- [X] T032 Adjust the run in `downloader-api/src/downloads/services/run-state.service.ts`, `downloader-api/src/downloads/dto/run.dto.ts` and `downloader-api/src/downloads/constants/downloads.messages.ts`: it starts with its folder and with each track already `queued`, `skipped`, `failed` or `no-link`, and has no opening, waiting nor URL. `Run.state`, `Run.project`, `Run.folder`, `Run.tracks`, `Run.counts`, `Run.error`, `Run.log`, `Track.position`, `Track.title`, `Track.state`, `Track.reason`, `LogEntry.time` and `LogEntry.text` follow data-model.md; the texts are those of the spec's log table, with the four counts in singular and plural
- [X] T033 [P] Read a list in `downloader-api/src/untitled/utils/project-list.ts`, with `downloader-api/src/untitled/dto/project-list.dto.ts`: an unknown value becomes a list or null, by every rule of contracts/project-list.md (FR-003)
- [X] T034 [P] Check a link in `downloader-api/src/untitled/utils/audio-link.ts`: right origin, path and file, without regard to case in the file, and the expiry read from the token (research.md section 5, FR-008, FR-009). Test addresses that only look right: another port, credentials, a host that starts or ends like the right one, `..`, an encoded slash, HTTP

**Checkpoint**: the list, its links and the state are ready

---

## Phase 3: User Story 1 - Archive a project from its list (Priority: P1) 🎯 MVP

**Goal**: paste a complete list, press the button and get every track saved with its own audio

**Independent Test**: paste a list written by hand and compare each file with the fake server's audio for the track of that name

- [X] T035 [US1] Download a track's audio in `downloader-api/src/untitled/services/audio.service.ts`, with `downloader-api/src/untitled/untitled.module.ts`, `downloader-api/src/untitled/constants/untitled.options.ts` (injectable audio origin and time limit) and the entries of `downloader-api/src/untitled/constants/untitled.errors.ts` as in data-model.md "Errors": no request for an expired link (`UNT-008`), no redirect followed, checks of status, size and format, `UNT-004`, `UNT-006`, `UNT-007`, `UNT-009`, no raw exception logged; test in `downloader-api/tests/integration/untitled/audio.int.spec.ts` (research.md section 6, FR-008, FR-009, FR-012)
- [X] T036 [P] [US1] Pick the project's folder by its id, name every track and keep the names in the folder's id file, save a track through `.part` and rename, never outside the downloads folder, with `DWN-003` when it cannot write, in `downloader-api/src/downloads/services/project-folder.service.ts`, `downloader-api/src/downloads/constants/downloads.errors.ts` and `downloader-api/src/downloads/constants/downloads.options.ts` (data-model.md "Files", "Naming the tracks" and "Picking the folder", FR-013, FR-014, FR-016, FR-024)
- [X] T037 [US1] Run the job in `downloader-api/src/downloads/services/download-runner.service.ts`: the first state of each track except `skipped` (data-model.md "Track"), one track after another with 2 s between two that make a request, a failed track does not stop the others, `UNT-009` and `DWN-003` end the run with the rest failed, unexpected exceptions become `UNT-006`, the links are dropped at the end (FR-006, FR-007, FR-010, FR-011)
- [X] T038 [US1] Expose the contract in `downloader-api/src/downloads/controllers/downloads.controller.ts`, `downloader-api/src/downloads/services/downloads.service.ts` and `downloader-api/src/downloads/downloads.module.ts`, imported by `downloader-api/src/app.module.ts`, with the 2 MB limit and the body errors as `DWN-001` in `downloader-api/src/configure-app.ts`: every status of `POST /api/downloads`, the event stream with `run` and `ping`, and only one of two simultaneous requests accepted (contracts/downloads.md, FR-004)
- [X] T055 [US1] Take `no-link` and `noLink` out of the run, its messages and the runner, in `downloader-api/src/downloads/` (`Track.state` and `Run.counts` in data-model.md, FR-017, FR-018, SC-005)
- [X] T056 [US1] Refuse an incomplete list in `downloader-api/src/downloads/services/downloads.service.ts` and `downloader-api/src/downloads/constants/downloads.errors.ts`, before the folder is created: `DWN-005` with the titles of the tracks with no link or an expired one, in singular and plural, leaving out the ones not identified (data-model.md "Track", contracts/downloads.md, FR-027, SC-007)
- [X] T039 [US1] Prove the story through HTTP in `downloader-api/tests/integration/downloads/archive-project.int.spec.ts`: acceptance scenarios 1 to 5 of US1, tracks that share a title, two tracks with the same audio, a cut, empty, refused and non-MP3 audio, a verification, and no fake token in the stream, the errors, the output or any file (FR-008, FR-022, SC-002, SC-006)
- [X] T040 [P] [US1] Create the contract's types in `downloader-app/src/lib/run.ts`, the request in `downloader-app/src/lib/api.ts` and the reading of a pasted text in `downloader-app/src/lib/project-list.ts`: the list, joined with the one before when both are of the same project, with its count of links, or the message to show (spec "Page and Messages", FR-003, FR-028)
- [X] T041 [US1] Build the title, the form and the error in `downloader-app/src/routes/-components/download-form.tsx` and `downloader-app/src/routes/index.tsx`, with `downloader-app/src/routes/useStartDownload.ts` and `downloader-app/src/routes/useDownloadRun.ts`: the pasted text never enters the field, its count or its message appears at once, the list is dropped once accepted and kept when refused, a refused text leaves the list before, "Baixando..." and disabled during a run (items 1 and 2, US1 scenarios 2, 4, 6, 7 and 8, FR-002, FR-011, FR-022, SC-001)

**Checkpoint**: `npm start` archives a project from a list, with the files in the folder

---

## Phase 4: User Story 2 - Follow the download (Priority: P2)

**Goal**: name, count, bar, tracks, summary and log, live

**Independent Test**: feed the page a run with one skipped and one failed, step by step, and check what it shows until the summary

- [X] T042 [P] [US2] Build the project's name, the "4 de 12" count and the bar in `downloader-app/src/routes/-components/run-progress.tsx` (FR-017, item 5 of "Page and Messages")
- [X] T043 [P] [US2] Build the track list, with an icon and a word per state and the reason of a failure, in `downloader-app/src/routes/-components/track-list.tsx` (FR-018, item 7)
- [X] T044 [P] [US2] Build the summary, with the three counts in singular and plural, the folder's path and the reason of an early end, in `downloader-app/src/routes/-components/run-summary.tsx` (FR-019, item 6)
- [X] T045 [P] [US2] Build "Ver log", collapsed, live and following the newest entry, in `downloader-app/src/routes/-components/run-log.tsx` (FR-020, item 8)
- [X] T046 [US2] Put the four parts on the page in `downloader-app/src/routes/index.tsx` as the spec's state table says, and test every state of that table and its Portuguese texts in `downloader-app/src/routes/index.test.tsx` (FR-023)
- [X] T047 [US2] Show the lost contact in `downloader-app/src/routes/-components/notice.tsx`, driven by `downloader-app/src/routes/useDownloadRun.ts`, with the last known state still visible until the stream is back (item 4)
- [X] T048 [US2] Prove the stream in `downloader-api/tests/integration/downloads/follow-download.int.spec.ts`: "0 de N" first, each change within 1 s, a second connection that gets the current run at once, and counts that add up to the total (US2 scenarios 1 to 5, FR-021, SC-004, SC-005)

**Checkpoint**: the user follows a run from start to summary

---

## Phase 5: User Story 3 - Complete a project (Priority: P2)

**Goal**: pasting another list of the same project downloads only what is missing

**Independent Test**: stop a run halfway, submit a list again and check that finished files were not requested again and no partial file was taken for a finished one

- [X] T049 [US3] Skip a track whose file exists, with or without a link and before any other state, and count it as ready when the list is checked, in `downloader-api/src/downloads/services/project-folder.service.ts` and `downloader-api/src/downloads/services/download-runner.service.ts` and `downloader-api/src/downloads/services/downloads.service.ts` (data-model.md "Track", FR-015, FR-027)
- [X] T050 [US3] Prove the story in `downloader-api/tests/integration/downloads/complete-project.int.spec.ts`: scenarios 1 to 5 of US3, a leftover `.part`, a link that expires during the run, two tracks with the same title that changed places between lists, and a second project with the same name in its own folder (SC-003, FR-024)

**Checkpoint**: pasting again is enough to finish a project

---

## Phase 6: User Story 4 - Get the list from the site (Priority: P2)

**Goal**: the page gives the steps and a script that makes the list

**Changed after T052**: the owner replaced the script of T051 with their own, which clicks the tracks and prints the list. The spec, the constitution, the steps and the messages follow it. T051 and T052 below record what was built first

**Independent Test**: run the script on a fake page data and a fake record of loads, and check the tracks it clicked and the list and texts it printed

- [X] T051 [US4] Create the script in `downloader-app/src/lib/list-script.js`, tested as text in `downloader-app/src/lib/list-script.test.ts`: `listar()`, the list of contracts/project-list.md, the texts of the spec, the newest link of each file, a prefetched track, more than 250 loads, a page that is not a project or whose data is of another one, a blocked copy, no link printed, and no request, click, scroll or cookie read (research.md section 3, FR-025, FR-026, US4 scenarios 2 to 6). Before writing it, ask the user for check 2 of quickstart.md and record its result there
- [X] T052 [US4] Build "Como conseguir a lista" in `downloader-app/src/routes/-components/list-steps.tsx` and `downloader-app/src/routes/index.tsx`: the steps, the warning, "Copiar script" and "Copiado", open when nothing ran yet and collapsed otherwise (item 3, FR-026, US4 scenario 1)

**Checkpoint**: the user goes from the site to the files with what the page offers

---

## Phase 7: Choosing the tracks (User Story 1)

**Goal**: the user sees the tracks and chooses which ones to download

- [X] T057 [US1] Accept `selected` in `POST /api/downloads` and run only the chosen tracks, in `downloader-api/src/untitled/utils/project-list.ts` and `downloader-api/src/downloads/services/`: positions with gaps, names from the whole list, missing links asked only for the chosen ones (contracts/downloads.md, data-model.md `Run.tracks` and `Track.position`, FR-027, FR-029, US1 scenarios 10 to 12)
- [X] T058 [US1] Build the list of tracks to choose in `downloader-app/src/routes/-components/track-picker.tsx`: checkboxes, "Todas as faixas", the count and "sem link" (item 2, FR-029, US1 scenario 9)
- [X] T059 [US1] Put it in `downloader-app/src/routes/-components/download-form.tsx` and send `selected`: the button's texts, the choice kept after a refusal and a list of the same project (FR-029, US1 scenarios 9 to 11). End `DWN-005` with the way out, in the spec, `downloader-api/src/downloads/constants/downloads.errors.ts` and its test: "Se preferir, desmarque essas faixas e baixe as outras.", or "essa faixa" with 1

- [X] T060 Run the API with the system's certificates in `package.json` and `downloader-api/package.json`, since an antivirus that inspects HTTPS made every download fail (research.md section 6)
- [X] T061 [US1] Add "Limpar" to the form and `DELETE /api/downloads` to the API, in `downloader-app/src/routes/-components/download-form.tsx` and `downloader-api/src/downloads/` (FR-030, contracts/downloads.md)
- [X] T062 [US3] Try failed tracks again with `POST /api/downloads/retry`, in `downloader-api/src/downloads/`: `Track.canRetry`, the same run going on, `DWN-006`, and only the links that a new try needs kept after the end (contracts/downloads.md, data-model.md `Track.canRetry`, FR-011, FR-031, US3 scenarios 6 to 9)
- [X] T063 [US3] Add "Tentar de novo" to each track in `downloader-app/src/routes/-components/track-list.tsx` and the button for all to `downloader-app/src/routes/-components/run-summary.tsx`, with `downloader-app/src/routes/useRetryTracks.ts` (FR-031, items 6 and 7 of "Page and Messages")
- [X] T064 [US2] Cancel a run with `DELETE /api/downloads`, in `downloader-api/src/downloads/` and `downloader-api/src/untitled/services/audio.service.ts`: the request in progress is aborted, no `.part` is left, the links are dropped, and the answer comes once a new run can start. Update contracts/downloads.md, data-model.md and research.md (FR-033, US2 scenarios 7 and 8)
- [X] T065 [US2] Put "Cancelar" in `downloader-app/src/routes/-components/download-form.tsx` during a run (FR-033, item 1)
- [X] T066 [US1] Take the place and the name in `POST /api/downloads` and tell the default place, in `downloader-api/src/downloads/`: a new error for a place that is not a full path, the folder rules of FR-024, and the same folder for a new try. Update contracts/downloads.md, data-model.md and plan.md (FR-013, FR-024, FR-032, US1 scenarios 13 and 15)
- [X] T067 [US1] Add "Salvar em" and "Nome da pasta" to `downloader-app/src/routes/-components/download-form.tsx`, with the last place kept in the browser (FR-032, item 2, US1 scenarios 13 to 15)
- [X] T068 Add the MIT license in `LICENSE` and in the `license` field of the `package.json` files, since the project will be open source
- [X] T069 [US4] Tell the user to open the project's cover before the script, in the steps and in the script itself, and show a picture in each step, a screenshot where it helps, in `downloader-app/src/routes/-components/step-pictures.tsx` (FR-026, item 3)

**Checkpoint**: the user archives only what they chose

---

## Phase 8: Polish

- [X] T053 [P] Say how to install, get a list, download, complete a project, keep the list private, contribute and credit the author in `README.md`
- [ ] T054 Run the manual checks of `specs/001-project-download/quickstart.md` with the user on the real site, and record the date and result of each one in that file. With the user's ok, bring the text of issue #1 in line with the spec

---

## Dependencies & Execution Order

- T030 → T031 → T035. T030 → T033 and T034 → T035.
- T032, T035 and T036 → T037 → T038 → T055 → T056 → T039. T055 and T056 came with the change to complete lists. T040 → T041.
- US2 needs T038 and T041. T042 to T045 → T046 → T047. T048 needs only T038.
- US3 needs T039. T049 → T050.
- US4: T051 → T052, which needs T041. T051 needs only the contract and the user's check.
- T057 → T058 → T059 → T053, so the README describes the choice.
- T054 comes last.

`/next-task` takes the tasks in order, one at a time. [P] only says which ones do not depend on each other.

## Parallel Example

```text
Foundational: T033 and T034 are one pure function each
US1: T036 and T040 touch different projects
US2: T042, T043, T044 and T045 are one component each
```

## Implementation Strategy

- **MVP**: phases 1 to 3. The user archives a project from a list in the contract's format.
- Then US2 (follow), US3 (complete) and US4 (the script), each one usable on its own.
- After T054, the `reviewer` subagent compares the diff with the spec, and the pull request opens.

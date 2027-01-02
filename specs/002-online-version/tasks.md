# Tasks: Online Version

**Input**: Design documents from `/specs/002-online-version/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/audio.md](contracts/audio.md), [quickstart.md](quickstart.md)

**Tests**: required by constitution VII. Each task writes its tests from the spec first, sees them fail, then implements until they pass, in one commit. Tests sit next to the file, as `*.test.ts(x)`, in `downloader-app`. `downloader-api` has no change.

**Organization**: grouped by user story, in priority order.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: touches other files than its neighbors and depends on no unfinished task
- **[Story]**: the user story the task belongs to

## Phase 1: Setup

**Purpose**: be allowed to build it, and know that the hosting can do it

- [X] T001 Amend `.specify/memory/constitution.md` to version 5.0.0, as plan.md drafts and the owner approved on 2027-01-01: principles I, III, IV, V and VI. In the same commit, change what `CLAUDE.md` says against it: the opening, the decision that only `untitled` knows the site, and the contract that every API route follows. No tests: docs only
- [X] T002 Create the function: the address check in `downloader-app/src/lib/site/audio-link.ts` (`isAudioLink`), the code in `downloader-app/src/lib/online/audio-handler.ts`, which takes the audio server's origin, and `downloader-app/api/audio.ts`, which only exports `POST`. Every row and rule of contracts/audio.md, tested against a fake audio server in `downloader-app/src/lib/online/fake-audio-server.ts`, with signed addresses, a recognizable fake token and a switch for each failure: a foreign or missing `Origin`, addresses that only look right (port, credentials, similar host, encoded slash, HTTP), a redirect, a verification, the abort reaching the audio server, and no token in an answer or in the console. Include `api` in `downloader-app/tsconfig.json` (FR-006, FR-007, FR-008)
- [X] T003 Prepare the online build: `downloader-app/vercel.json` (`build:online`, `maxDuration` 300, `supportsCancellation`), the script in `downloader-app/package.json`, the mode in `downloader-app/vite.config.ts` and `IS_ONLINE` in `downloader-app/src/lib/version.ts` (research.md sections 2 and 3)
- [X] T004 **Skipped by the owner on 2027-01-01: check 1 moves to T022, before the release.** Only the function was checked on the preview: it runs, and refuses an invalid link. The task was: check a real track over 4.5 MB by hand on a preview deploy, which the owner creates (quickstart.md "Deploy" and "How to do check 1"), and record the result in `specs/002-online-version/quickstart.md` and `specs/002-online-version/research.md` section 1. **If it does not arrive whole, stop: the plan changes before any other task**

**Checkpoint**: the constitution allows it, and the function runs at Vercel. A large track was proved on 2027-01-02, on a preview (quickstart.md, check 1)

---

## Phase 2: Foundational

**Purpose**: one page that can take either downloader, and the rules that the online one needs

- [X] T005 Move what calls the API out of the components, with no change that the user sees: `downloader-app/src/routes/useDownloader.ts` and `downloader-app/src/routes/useLocalDownloader.ts` give `run`, `isOffline`, `start`, `retry` and `clear` to `downloader-app/src/routes/index.tsx`, and `downloader-app/src/routes/-components/download-form.tsx` takes them, and the fields of the destination, from the page. The tests of 001 keep their expectations (plan.md "Structure Decision", FR-002)
- [X] T006 [P] Bring the rules of names to `downloader-app/src/lib/online/file-names.ts`, with the cases of the API's tests, and the `.zip` name: from "Nome do arquivo" or the project, valid on Windows, with no repeated `.zip` (FR-010, FR-011)
- [X] T007 [P] Add to `downloader-app/src/lib/site/audio-link.ts` whether a link leads to a track's own file and whether it expired, and create `downloader-app/src/lib/site/mp3.ts`, with the cases of the API's tests (FR-003)
- [X] T008 Settle the tracks in `downloader-app/src/lib/online/settle-tracks.ts`: which are queued, which fail as not identified, and the refusals `UNT-002`, `DWN-004` and `DWN-005` with the texts of the local app (data-model.md "Errors", FR-004)

**Checkpoint**: the local app is the same, and the page knows the rules

---

## Phase 3: User Story 1 - Get a project as a .zip without installing (Priority: P1) 🎯 MVP

**Goal**: paste a list, press the button and get a `.zip`

**Independent Test**: download from the fake audio server and compare each file of the `.zip` with its audio

- [X] T009 [US1] Get one audio in `downloader-app/src/lib/online/fetch-audio.ts`: a link becomes a `Blob`, or `UNT-006`, `UNT-007`, `UNT-008`, `UNT-009` or `ONL-003`, as contracts/audio.md "How the page reads the answer" says, with the limit of 300 s and no raw exception kept. Tested with the real handler behind `fetch`
- [X] T010 [P] [US1] Build the files in `downloader-app/src/lib/online/zip-parts.ts`, with `client-zip` added to `downloader-app/package.json`, and hand them over in `downloader-app/src/lib/online/save-file.ts`: data-model.md "Parts" whole, with the limit as a constant that the tests can lower. The tests open the `.zip` and compare its names and content, accents included (FR-010, FR-011, FR-020, SC-008)
- [X] T011 [US1] Run the download in `downloader-app/src/lib/online/online-run.ts`: the `Run` of data-model.md, `Run.zip` in `downloader-app/src/lib/run.ts` included, one track after another with 2 s between two requests, a failed track does not stop the others, a full part is saved and its audio dropped, and the last one is saved when every track arrived. The log has the texts of 001 and "Arquivo salvo". Test a whole project, chosen tracks only, equal titles, a foreign link, 3 parts and a track alone over the limit (FR-003, FR-004, FR-005, FR-012, FR-020, SC-002, SC-005)
- [X] T012 [US1] Connect it to the page in `downloader-app/src/routes/useOnlineDownloader.ts` and `downloader-app/src/routes/useDownloader.ts`, with `downloader-app/src/routes/-components/file-name-field.tsx` in the place of the destination and the `.zip` name below the tracks (US1 scenarios 1 to 6, FR-001, FR-011)
- [ ] T013 [US1] Show the online texts of spec "Page and Messages": "Online" and "Instalar no computador" in `downloader-app/src/routes/-components/page-header.tsx`, an icon on a phone; the notice in `downloader-app/src/routes/-components/online-notice.tsx`; the text to keep the page open and the one about parts in `downloader-app/src/routes/-components/run-progress.tsx`; and the summary with no folder nor "já existia" in `downloader-app/src/routes/-components/run-summary.tsx`. None of them in the local app (FR-017, FR-018)

**Checkpoint**: the online page downloads a whole project

---

## Phase 4: User Story 4 - The local app stays as it is (Priority: P1)

**Goal**: whoever installed the app sees no difference

**Independent Test**: every test of 001 passes, and the local build holds nothing of the online version

- [ ] T014 [US4] Guard both builds in `.github/workflows/main.yml`: build each one, and fail when the local one holds `/api/audio` or the online one holds `/api/downloads`. Change its comment about having no deploy. Run the same check by hand, and the tests of `downloader-api` (FR-002, SC-006)

---

## Phase 5: User Story 2 - Follow the download and recover from failures (Priority: P2)

**Goal**: no track that arrived is lost by a failure or by a wrong click

**Independent Test**: a run with one failure and one with a verification, checking the page and the `.zip` at each step

- [ ] T015 [US2] End early and try again in `downloader-app/src/lib/online/online-run.ts`: `UNT-009` and `ONL-003` end the run and leave the rest to try again, except the expired ones; a new try of one track or of all goes on with the same run; only the links with `canRetry` stay; what arrived makes the next file, as data-model.md "Parts" says for before and after a split (FR-003, FR-009, FR-012, FR-016)
- [ ] T016 [US2] Cancel and clear in `downloader-app/src/lib/online/online-run.ts`: the request and the pause are aborted, the audio and the links dropped, nothing saved, and a late answer changes nothing (FR-014)
- [ ] T017 [US2] Offer the file in `downloader-app/src/routes/-components/zip-actions.tsx`, inside the summary: "Baixar .zip com 11 faixas", "Baixar de novo", none when nothing arrived, and "Tentar de novo" as the secondary button (US2 scenarios 2, 3, 4 and 8, FR-012, FR-013)
- [ ] T018 [US2] Ask before dropping tracks in `downloader-app/src/routes/-components/discard-question.tsx`, for "Cancelar", "Limpar" and another run, as the spec's "Confirmation" describes: the download goes on, "Voltar" has the focus, Esc closes it, and it closes by itself once the file is saved. Nothing is asked without such tracks, nor in the local app (US2 scenarios 5 and 7, FR-019)
- [ ] T019 [US2] Ask for the browser's confirmation on leaving in `downloader-app/src/routes/useOnlineDownloader.ts`, only during a run or with tracks in no saved file (US2 scenario 6, FR-015)

**Checkpoint**: failures and clicks lose nothing without a warning

---

## Phase 6: User Story 3 - Each visitor on their own (Priority: P2)

**Goal**: visitors do not meet, and the server remembers nothing

**Independent Test**: five runs at once, and a search for the fake token everywhere

- [ ] T020 [US3] Prove it in `downloader-app/src/routes/online-version.test.tsx`: five runs of different projects at once over the same handler, each `.zip` with its own tracks only; each request carries one link and nothing else of the list; and no fake token on the page, in the log, in the console or in the browser's storage, after a run with every kind of failure (US3, FR-005, FR-008, FR-016, FR-018, SC-003, SC-004)

---

## Phase 7: Polish

- [ ] T021 [P] Tell about the online version in `README.md` and `README.pt-BR.md`: what it is, its address, what it does not do, how to publish one's own, and the sentences that say that the app runs only on the user's computer. Add its commands and pitfalls to `CLAUDE.md`
- [ ] T022 Do checks 1 to 12 of `specs/002-online-version/quickstart.md` with the owner, on a preview deploy, and record them there. Adjust the limit of a part in `downloader-app/src/lib/online/zip-parts.ts` if check 5 asks for it (SC-001, SC-007)

---

## Dependencies & Execution Order

- **Phase 1** first, in order. T004 was skipped, and its check passed on 2027-01-02, after T012.
- **Phase 2**: T005, T006 and T007 in any order. T008 needs T007.
- **US1**: T009 needs T007. T010 needs T006. T011 needs T008, T009 and T010. T012 needs T005 and T011. T013 needs T012.
- **US4** needs T012, when the online build first has its own code.
- **US2** needs US1. T015 to T019 in order.
- **US3** needs US2, since it goes through every failure.
- **Polish** comes last. T021 needs the public address.

## Parallel Example

```text
After T005: T006 (names) and T007 (links and MP3)
In US1: T009 (one audio) and T010 (the files)
```

## Implementation Strategy

`/next-task` does one task per run, in the order of the file. **MVP**: up to T013, a project that downloads with no
failure. It is not published before US2 and US3: without them, a wrong click loses everything. The
pull request waits for T022. After the merge, the owner publishes it through the `web` branch (quickstart.md "Deploy").
